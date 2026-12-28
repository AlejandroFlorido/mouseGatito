# Solo Windows. Oculta/restaura la flecha y avisa cuando Windows muestra el cursor de espera.
# Seguridad: si la app se cierra o falla, stdin se corta y la flecha se restaura sola.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Cur {
  [StructLayout(LayoutKind.Sequential)] public struct INFO { public int cbSize; public int flags; public IntPtr h; public int x; public int y; }
  [DllImport("user32.dll")] static extern bool GetCursorInfo(ref INFO i);
  [DllImport("user32.dll")] static extern IntPtr LoadCursor(IntPtr h, int id);
  [DllImport("user32.dll")] static extern IntPtr CreateCursor(IntPtr h, int x, int y, int w, int ht, byte[] a, byte[] b);
  [DllImport("user32.dll")] static extern bool SetSystemCursor(IntPtr h, uint id);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, IntPtr c, uint d);
  public static void Hide() {
    byte[] a = new byte[128], b = new byte[128]; for (int i = 0; i < 128; i++) a[i] = 0xFF;
    // flecha, espera, mano, flecha+espera
    foreach (uint id in new uint[] { 32512, 32514, 32649, 32650 }) SetSystemCursor(CreateCursor(IntPtr.Zero, 0, 0, 32, 32, a, b), id);
  }
  public static void Show() { SystemParametersInfo(0x0057, 0, IntPtr.Zero, 0); }
  public static bool Busy() {
    INFO i = new INFO(); i.cbSize = Marshal.SizeOf(typeof(INFO)); if (!GetCursorInfo(ref i)) return false;
    return i.h != IntPtr.Zero && (i.h == LoadCursor(IntPtr.Zero, 32514) || i.h == LoadCursor(IntPtr.Zero, 32650));
  }
}
'@
$hidden = $false; $busy = $false
$in = New-Object IO.StreamReader([Console]::OpenStandardInput())
[Console]::Out.WriteLine('ready')
try {
  $task = $in.ReadLineAsync()
  while ($true) {
    if ($task.Wait(150)) {
      $cmd = $task.Result
      if ($null -eq $cmd -or $cmd -eq 'quit') { break }
      if ($cmd -eq 'hide') { [Cur]::Hide(); $hidden = $true }
      if ($cmd -eq 'show') { [Cur]::Show(); $hidden = $false }
      $task = $in.ReadLineAsync()
    }
    $b = [Cur]::Busy()
    if ($b -ne $busy) { $busy = $b; [Console]::Out.WriteLine($(if ($b) { 'busy' } else { 'free' })) }
  }
} finally { if ($hidden) { [Cur]::Show() } }
