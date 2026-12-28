#!/bin/sh
# Capa base del motor en el simulador y los Thunderbirds: 40 s de una exhibición real, sin voces, con el volumen igualado. Uso: audio-vuelo.sh oulu.wav salida.m4a
set -e
ffmpeg -v error -y -ss 21.5 -t 40 -i "$1" -af "highpass=f=28,dynaudnorm=f=700:g=9:p=0.6:m=6:r=0.16,alimiter=limit=0.8:level=false" -ar 48000 -ac 2 -c:a aac -b:a 112k -movflags +faststart "$2"
