# UMBRA — Website Diorama 3D & Mini-Flyer

Portada interactiva 3D con **Pass-Through Portal** (Stencil Buffer), proyección **Off-Axis** impulsada por **MediaPipe FaceLandmarker** (con fallback automático por cursor y giroscopio móvil), y acceso al panel de coordenadas de misión.

## Inicio Rápido

```bash
npm run build
node server.js
```

El servidor corre en el puerto `3030` (sin dependencias externas):
* **Website Diorama UMBRA**: `http://localhost:3030/`

## Placeholder del Tráiler

Cuando el tráiler oficial esté listo, guárdalo en:
`public/media/trailer_umbra.mp4`

El reproductor integrado dentro de **`Únete a nuestra misión →`** detectará automáticamente el archivo y reemplazará el placeholder visual sin necesidad de modificar código.

## Regenerar el `.glb` Optimizado del Alien (Opcional)

Si actualizas el modelo o las texturas del Alien en Unity:
```bash
python scripts/prepare_textures.py
"C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python scripts/export_alien_glb.py
```
