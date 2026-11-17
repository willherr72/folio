//! Successful immutable-source proofs; the owner must keep its source immutable
//! and check current permissions before consulting this cache.
use std::{collections::VecDeque,sync::{Mutex,OnceLock}};

const MAX_EMPTY_PAGES:usize=64;
#[derive(Default)]
struct EmptyPages {
    pages:VecDeque<usize>,
    promotion_attempted:bool,
}

#[derive(Default)]
pub(crate) struct Admission {
    succeeded: [OnceLock<()>; 2],
    // Annotations-allowed discovery only. No parsed data, errors or edit authority.
    empty:Mutex<EmptyPages>,
}

impl Admission {
    pub(crate) fn succeeded(&self, annotations: bool) -> bool {
        self.succeeded[usize::from(annotations)].get().is_some()
    }

    pub(crate) fn check_empty<E>(&self,page:usize,validate:impl FnOnce()->Result<bool,E>)->Result<bool,E> {
        {
            let mut state=self.empty.lock().unwrap_or_else(|e|e.into_inner());
            if let Some(position)=state.pages.iter().position(|known|*known==page) {
                state.pages.remove(position);state.pages.push_back(page);return Ok(true);
            }
        }
        // Never hold a lock across a validator (or record an error, false result
        // or panic). Promotion may consult this same owner's hint state.
        let empty=validate()?;
        if empty {
            let mut state=self.empty.lock().unwrap_or_else(|e|e.into_inner());
            if let Some(position)=state.pages.iter().position(|known|*known==page) {state.pages.remove(position);}
            while state.pages.len()>=MAX_EMPTY_PAGES {state.pages.pop_front();}
            state.pages.push_back(page);
        }
        Ok(empty)
    }

    /// An optimization hint, not cached failure or full source admission. The
    /// caller still runs the original validator and records success only there.
    pub(crate) fn should_promote_empty(&self,page:usize)->bool {
        let mut state=self.empty.lock().unwrap_or_else(|e|e.into_inner());
        if state.pages.len()<2 || state.pages.contains(&page) || state.promotion_attempted {return false;}
        state.promotion_attempted=true;true
    }

    pub(crate) fn check<E>(
        &self,
        annotations: bool,
        validate: impl FnOnce() -> Result<(), E>,
    ) -> Result<(), E> {
        let slot = &self.succeeded[usize::from(annotations)];
        if slot.get().is_some() {
            return Ok(());
        }
        validate()?;
        // Worker requests are serialized. If this type is later shared, a
        // duplicate successful validation is harmless; never cache a failure.
        let _ = slot.set(());
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    #[test]
    fn successful_admission_runs_once_per_mode() {
        let cache = Admission::default();
        let calls = Cell::new(0);
        for mode in [true, true, false, false, true] {
            cache.check(mode, || { calls.set(calls.get() + 1); Ok::<_, ()>(()) }).unwrap();
        }
        assert_eq!(calls.get(), 2);
    }

    #[test]
    fn permissive_success_does_not_authorize_strict_mode() {
        let cache = Admission::default();
        cache.check(true, || Ok::<_, &str>(())).unwrap();
        assert_eq!(cache.check(false, || Err("annotations")), Err("annotations"));
    }

    #[test]
    fn failures_are_retried_and_keep_their_error() {
        let cache = Admission::default();
        let calls = Cell::new(0);
        for expected in 1..=3 {
            let result = cache.check(true, || { calls.set(calls.get() + 1); Err(calls.get()) });
            assert_eq!(result, Err(expected));
        }
        cache.check(true, || Ok::<_, usize>(())).unwrap();
        assert_eq!(cache.check(true, || Err(4)), Ok(()));
    }

    #[test]
    fn another_source_starts_unvalidated() {
        let original = Admission::default();
        original.check(true, || Ok::<_, &str>(())).unwrap();
        let next = Admission::default();
        assert_eq!(next.check(true, || Err("changed source")), Err("changed source"));
    }

    #[test]
    fn panic_does_not_record_success() {
        let cache = Admission::default();
        assert!(std::panic::catch_unwind(|| cache.check::<()>(true, || panic!("validator"))).is_err());
        assert_eq!(cache.check(true, || Err("retry")), Err("retry"));
    }

    #[test]
    fn empty_form_memo_reuses_only_successful_owner_bound_proofs() {
        let cache=Admission::default();let calls=Cell::new(0);
        for _ in 0..3 {assert!(cache.check_empty(0,||{calls.set(calls.get()+1);Ok::<_,&str>(true)}).unwrap());}
        assert_eq!(calls.get(),1);
        assert!(!cache.succeeded(true)&&!cache.succeeded(false));
        assert_eq!(cache.check(false,||Err("strict validation required")),Err("strict validation required"));
        assert_eq!(Admission::default().check_empty(0,||Err("different source")),Err("different source"));
        for _ in 0..2 {assert_eq!(cache.check_empty(1,||Err("retry failure")),Err("retry failure"));}
        for _ in 0..2 {assert!(!cache.check_empty(1,||Ok::<_,&str>(false)).unwrap());}
        assert!(std::panic::catch_unwind(||cache.check_empty::<()>(1,||panic!("original validator panic"))).is_err());
        assert_eq!(cache.check_empty(1,||Err("still unvalidated")),Err("still unvalidated"));
    }

    #[test]
    fn empty_form_memo_eviction_is_bounded_and_retains_recent_access() {
        let cache=Admission::default();
        for page in 0..MAX_EMPTY_PAGES {assert!(cache.check_empty(page,||Ok::<_,&str>(true)).unwrap());}
        assert!(cache.check_empty(0,||Err("must remain cached")).unwrap());
        assert!(cache.check_empty(MAX_EMPTY_PAGES,||Ok::<_,&str>(true)).unwrap());
        assert!(!cache.check_empty(1,||Ok::<_,&str>(false)).unwrap(),"Least-recent proof must be evicted");
        assert!(cache.check_empty(0,||Err("recent proof must survive")).unwrap());
    }

    #[test]
    fn empty_form_memo_promotion_hint_never_authorizes_either_mode() {
        let cache=Admission::default();
        assert!(!cache.should_promote_empty(0));
        for page in [0,1] {cache.check_empty(page,||Ok::<_,&str>(true)).unwrap();}
        assert!(!cache.should_promote_empty(0));
        assert!(cache.should_promote_empty(2));assert!(!cache.should_promote_empty(3));
        assert_eq!(cache.check(true,||Err("full validation failed")),Err("full validation failed"));
        assert_eq!(cache.check(false,||Err("strict validation failed")),Err("strict validation failed"));
        cache.check(true,||Ok::<_,&str>(())).unwrap();
        assert!(cache.succeeded(true)&&!cache.succeeded(false));
    }
}
