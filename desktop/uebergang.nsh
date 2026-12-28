; Alte WerkSuite (bis 2.9, öffnete sich im Browser): bleibt als „Alte WerkSuite (Browser)“ erreichbar, weil ihre Projekte im Browser liegen.
; Ihr Deinstaller wird ersetzt, damit er später nicht die Symbole und Dateitypen des neuen Programms löscht.
!macro werkUebergang ALT START TISCH SCHLUESSEL
  ${If} ${FileExists} "${ALT}\deinstallieren.ps1"
    ${If} ${FileExists} "${START}\WerkSuite.lnk"
    ${AndIfNot} ${FileExists} "${START}\Alte WerkSuite (Browser).lnk"
      Rename "${START}\WerkSuite.lnk" "${START}\Alte WerkSuite (Browser).lnk"
    ${EndIf}
    FileOpen $0 "${ALT}\deinstallieren.ps1" w
    FileWrite $0 "# Entfernt nur die alte Browser-Version. Das neue Programm bleibt unberuehrt.$\r$\n"
    FileWrite $0 "param([switch]$$Silent)$\r$\n"
    FileWrite $0 "Add-Type -AssemblyName System.Windows.Forms$\r$\n"
    FileWrite $0 "if (-not $$Silent) { if ([System.Windows.Forms.MessageBox]::Show('Alte Browser-Version der WerkSuite entfernen? Das neue Programm bleibt.', 'WerkSuite', 'YesNo', 'Question') -ne 'Yes') { return } }$\r$\n"
    FileWrite $0 "try { . $\"$$PSScriptRoot\kontext-menue.ps1$\"; Remove-WerkMenue } catch {}$\r$\n"
    FileWrite $0 "Remove-Item -LiteralPath '${START}\Alte WerkSuite (Browser).lnk' -Force -ErrorAction SilentlyContinue$\r$\n"
    FileWrite $0 "Remove-Item -Path 'HKCU:\${SCHLUESSEL}' -Recurse -Force -ErrorAction SilentlyContinue$\r$\n"
    FileWrite $0 "Start-Process -WindowStyle Hidden cmd.exe $\"/c timeout /t 2 /nobreak >nul & rmdir /s /q `$\"$$PSScriptRoot`$\"$\"$\r$\n"
    FileClose $0
    WriteRegStr HKCU "${SCHLUESSEL}" "DisplayName" "WerkSuite (alte Browser-Version)"
  ${EndIf}
!macroend
; Verknüpfungen auf dem Desktop, die es schon gab, zeigen ab jetzt auf das neue Programm
!macro werkTisch TISCH N EXE ICO
  ${If} ${FileExists} "${TISCH}\${N}.lnk"
    CreateShortCut "${TISCH}\${N}.lnk" "${EXE}" "--app=${N}" "${ICO}" 0
    WinShell::SetLnkAUMI "${TISCH}\${N}.lnk" "ch.werksuite.${N}"
  ${EndIf}
!macroend
