---
title: Spectral Path Tracer
summary: A physically based, wavelength-by-wavelength path tracer for triangle meshes, written in JavaScript and WebGL with no outside libraries.
stack: JavaScript · WebGL
order: 1
tile: large
demo: https://oliverhardi.github.io/webgl-pathtracer/
cover: /images/spectralpt/web/spectral3.jpg
images:
  - /images/spectralpt/web/spectral0.jpg
  - /images/spectralpt/web/spectral1.jpg
  - /images/spectralpt/web/spectral2.jpg
  - /images/spectralpt/web/spectral3.jpg
  - /images/spectralpt/web/spectral4.jpg
  - /images/spectralpt/web/spectral5.jpg
  - /images/spectralpt/web/spectral6.jpg
  - /images/spectralpt/web/spectral7.jpg
  - /images/spectralpt/web/spectral8.jpg
  - /images/spectralpt/web/spectral9.jpg
  - /images/spectralpt/web/spectral10.jpg
  - /images/spectralpt/web/spectral11.jpg
  - /images/spectralpt/web/spectral12.jpg
  - /images/spectralpt/web/spectral13.jpg
  - /images/spectralpt/web/spectral14.jpg
  - /images/spectralpt/web/spectral15.jpg
  - /images/spectralpt/web/spectral16.jpg
  - /images/spectralpt/web/spectral17.jpg
  - /images/spectralpt/web/spectral18.jpg
  - /images/spectralpt/web/spectral19.jpg
---

This is a physically based path tracer implemented in JavaScript and WebGL. It simulates light transport in a 3D scene built from triangle meshes. Every feature was built from scratch, without outside libraries.

- Spectral, wavelength-based rendering
- A custom BVH (bounding volume hierarchy)
- glTF imports (separated `.gltf` + `.bin`)
- Multiple importance sampling with environment-map importance sampling
- Automatic conversion from common material formats to custom spectral PBR materials
- Camera lens simulation (focal length, aperture radius and so on) for depth of field
