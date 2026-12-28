#!/bin/sh
# Banda sonora de la intro. Uso: audio-intro.sh misawa.wav despegues.wav salida.m4a
# 1) despegue real que se acerca (Misawa)  2) empujón al encender la poscombustión (5,95 s)  3) pasada real, con el cruce en 8,31 s
set -e
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "
[0:a]atrim=23.4:31.2,asetpts=PTS-STARTPTS,highpass=f=28,equalizer=f=75:t=q:w=0.8:g=5,volume='pow(10,(17+9*max(0,1-t/4.5)-6*min(1,max(0,(t-1.8)/1.2))+10*min(1,max(0,(t-5.9)/0.15)))/20)*min(1,t/0.8)*min(1,max(0,(7.8-t)/0.7))':eval=frame[a];
[1:a]atrim=14.64:19.15,asetpts=PTS-STARTPTS,highpass=f=28,equalizer=f=75:t=q:w=0.8:g=5,volume='7*(0.12+0.88/sqrt(1+pow((t-1.31)/0.8,2)))*min(1,t/0.5)*min(1,(4.51-t)/2.4)':eval=frame,adelay=7000:all=1[b];
[a][b]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.84:attack=3:release=120:level=false" -ar 48000 -ac 2 -c:a aac -b:a 160k -movflags +faststart "$3"
