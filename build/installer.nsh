; Al desinstalar: cierra la app, quita el inicio automático y devuelve la flecha normal.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.mousegatito.app"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Mouse Gatito"
  System::Call 'user32::SystemParametersInfo(i 0x0057, i 0, i 0, i 0)'
!macroend
