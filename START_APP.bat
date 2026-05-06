@echo off
title PDF Compressor V4 - Professional Edition
echo [1/2] Iniciando Servidor de Compresion (Nivel 3)...
start /min python server.py
echo [2/2] Iniciando Interfaz Web (Vite)...
npm run dev
pause
