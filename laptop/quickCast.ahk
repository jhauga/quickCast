; quickCast: open the quickCast screen and connect the TV with one button.
; Starts quietly and waits for the remote. See docs/set-up-the-laptop.md.
#Requires AutoHotkey v2.0
#SingleInstance Force
Persistent
SetWorkingDir(A_ScriptDir)

#Include lib\All.ahk

App.Start(A_Args)
