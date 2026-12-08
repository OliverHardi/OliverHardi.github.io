---
title: 3D Boid Simulation
summary: Flocking simulation in C++ with OpenGL + CUDA interop, using spatial hashing and a GPU radix sort for neighbour lookup.
stack: C++ · OpenGL · CUDA
order: 6
tile: small
---

A 3D boid simulation implemented in C++ using OpenGL + CUDA interop. The boid algorithm simulates the flocking behaviour of birds through three rules: separation, alignment and cohesion. A spatial hashing scheme brings neighbour lookup down to O(n).

OpenGL compute shaders build the hashes, which are then sorted by a CUDA kernel using a radix sort.
