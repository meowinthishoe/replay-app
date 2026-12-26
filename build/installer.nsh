; (electron-builder takes this file by itself) Uninstalled, the app no longer opens the links of the button on Momentum's website.
; An update uninstalls the old version too: those stay then
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegKey HKCU "Software\Classes\surfapp"
  ${endIf}
!macroend
