# Windows-only regression; destroys only its own in-process fixture windows.
param([string]$DriverPath=(Join-Path $PSScriptRoot '../set-release-dialog.ps1'))
$ErrorActionPreference='Stop'
$source=Get-Content -Raw -LiteralPath $DriverPath
$match=[regex]::Match($source,'(?s)Add-Type -TypeDefinition @"\r?\n(.*?)\r?\n"@')
if(!$match.Success){throw 'Driver native definition not found'}
Add-Type -TypeDefinition $match.Groups[1].Value
Add-Type -TypeDefinition @'
using System;using System.Text;using System.Runtime.InteropServices;using System.ComponentModel;
public static class ReadinessFixture {
 [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr CreateWindowEx(int ex,string cls,string text,int style,int x,int y,int w,int h,IntPtr parent,IntPtr menu,IntPtr instance,IntPtr param);
 [DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr w,int cmd);
 [DllImport("user32.dll")]public static extern bool EnableWindow(IntPtr w,bool enable);
 [DllImport("user32.dll")]public static extern bool DestroyWindow(IntPtr w);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr w,StringBuilder b,int n);
 [StructLayout(LayoutKind.Sequential)]struct Message {public IntPtr hwnd;public uint message;public IntPtr wparam,lparam;public uint time;public int x,y;public uint reserved;}
 [DllImport("user32.dll")]static extern bool PeekMessage(out Message message,IntPtr window,uint min,uint max,uint flags);
 public static IntPtr Window,Edit,Button;
 public static void Create(string title,string action,int editId){
  Window=CreateWindowEx(0,"#32770",title,unchecked((int)0x80C00000),-32000,-32000,300,180,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);
  if(Window==IntPtr.Zero)throw new Win32Exception(Marshal.GetLastWin32Error());
  Edit=CreateWindowEx(0,"Edit","unchanged",0x50000000,10,10,200,25,Window,(IntPtr)editId,IntPtr.Zero,IntPtr.Zero);
  Button=CreateWindowEx(0,"Button","&"+action,0x50000000,10,50,80,25,Window,(IntPtr)1,IntPtr.Zero,IntPtr.Zero);
  if(Edit==IntPtr.Zero||Button==IntPtr.Zero)throw new Win32Exception(Marshal.GetLastWin32Error());
 }
 public static string Value(){var b=new StringBuilder(512);GetWindowText(Edit,b,b.Capacity);return b.ToString();}
 public static bool AcceptedAt(IntPtr w,string action){Message m;return PeekMessage(out m,action=="Save"?Button:w,action=="Save"?0x00F5u:0x0111u,action=="Save"?0x00F5u:0x0111u,1);}
 public static void Close(){if(Window!=IntPtr.Zero){DestroyWindow(Window);Window=IntPtr.Zero;}}
}
'@
$failures=[Collections.Generic.List[string]]::new();$checks=0;$ownedPid=[Diagnostics.Process]::GetCurrentProcess().Id
function Check([bool]$Condition,[string]$Name){$script:checks++;if(!$Condition){$script:failures.Add($Name);Write-Output "FAIL: $Name"}else{Write-Output "PASS: $Name"}}
foreach($case in @(@{title='Open a PDF';action='Open';edit=1148},@{title='Save a PDF copy';action='Save';edit=1001},@{title='Import a font';action='Open';edit=1148})){
 try{
  [ReadinessFixture]::Create($case.title,$case.action,$case.edit);$w=[ReadinessFixture]::Window
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,$case.title) -eq [IntPtr]::Zero) "$($case.title): hidden window is not ready"
  $changed=[FolioDialogAutomation]::SetFilename($w,'early.pdf',$case.action)
  Check (!$changed -and [ReadinessFixture]::Value() -eq 'unchanged') "$($case.title): hidden filename is untouched"
  [ReadinessFixture]::ShowWindow($w,4)|Out-Null;[ReadinessFixture]::EnableWindow($w,$false)|Out-Null
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,$case.title) -eq [IntPtr]::Zero) "$($case.title): disabled dialog is not ready"
  [ReadinessFixture]::EnableWindow($w,$true)|Out-Null;[ReadinessFixture]::EnableWindow([ReadinessFixture]::Button,$false)|Out-Null
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,$case.title) -eq [IntPtr]::Zero) "$($case.title): disabled action is not ready"
  [ReadinessFixture]::EnableWindow([ReadinessFixture]::Button,$true)|Out-Null;[ReadinessFixture]::EnableWindow([ReadinessFixture]::Edit,$false)|Out-Null
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,$case.title) -eq [IntPtr]::Zero) "$($case.title): disabled filename is not ready"
  [ReadinessFixture]::EnableWindow([ReadinessFixture]::Edit,$true)|Out-Null
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,$case.title) -eq $w) "$($case.title): ready window found"
  Check ([FolioDialogAutomation]::Find($ownedPid,$case.action,'Wrong title') -eq [IntPtr]::Zero) "$($case.title): other title refused"
  Check ([FolioDialogAutomation]::Find(0,$case.action,$case.title) -eq [IntPtr]::Zero) "$($case.title): other process refused"
  Check ([FolioDialogAutomation]::SetFilename($w,'ready.pdf',$case.action) -and [ReadinessFixture]::Value() -eq 'ready.pdf') "$($case.title): ready filename read-back"
  Check (![FolioDialogAutomation]::Accept($w,0,$case.action,$case.title)) "$($case.title): accept rejects another process"
  Check (![FolioDialogAutomation]::Accept($w,$ownedPid,$case.action,'Wrong title')) "$($case.title): accept rejects another title"
  Check (![FolioDialogAutomation]::Accept($w,$ownedPid,'Wrong action',$case.title)) "$($case.title): accept rejects another action"
  $firstEdit=[ReadinessFixture]::Edit;$firstButton=[ReadinessFixture]::Button
  try{
   [ReadinessFixture]::Create($case.title,$case.action,$case.edit);[ReadinessFixture]::ShowWindow([ReadinessFixture]::Window,4)|Out-Null
   [ReadinessFixture]::ShowWindow($w,0)|Out-Null
   Check (![FolioDialogAutomation]::Accept($w,$ownedPid,$case.action,$case.title)) "$($case.title): hidden pinned handle never falls back to competing ready dialog"
  }finally{
   [ReadinessFixture]::Close();[ReadinessFixture]::Window=$w;[ReadinessFixture]::Edit=$firstEdit;[ReadinessFixture]::Button=$firstButton
   [ReadinessFixture]::ShowWindow($w,4)|Out-Null
  }
  $posted=[FolioDialogAutomation]::Accept($w,$ownedPid,$case.action,$case.title)
  Check ($posted -and [ReadinessFixture]::AcceptedAt($w,$case.action)) "$($case.title): acceptance posted to exact read-back handle"
 }finally{[ReadinessFixture]::Close()}
}
if($failures.Count){throw "$($failures.Count) readiness regressions failed out of $checks checks"}
Write-Output "$checks readiness checks passed"
