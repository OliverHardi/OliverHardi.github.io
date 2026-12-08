---
title: Barnes–Hut N-body Simulation
summary: A large-scale, multithreaded gravity simulation in C++ and OpenGL using the Barnes–Hut quadtree algorithm.
stack: C++ · OpenGL
order: 4
tile: small
repo: https://github.com/OliverHardi/barnes-hut/
cover: /images/barneshut/web/barneshut0.jpg
images:
  - /images/barneshut/web/barneshut0.jpg
  - /images/barneshut/web/barneshut1.jpg
  - /images/barneshut/web/barneshut2.jpg
---

A C++ implementation of a large-scale N-body simulation using the Barnes–Hut algorithm.

The Barnes–Hut algorithm is an efficient way to simulate gravitational interactions between a large number of bodies. It works by recursively dividing the simulation space into a hierarchical tree structure called a quadtree.

Separately from the Barnes–Hut step, a spatially hashed grid handles collision detection and resolution between bodies.

The force and collision calculations are multithreaded to greatly improve performance, and the circles are drawn with instancing in OpenGL.
