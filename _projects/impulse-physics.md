---
title: Impulse Physics Engine
summary: A 2D rigid-body physics engine in JavaScript using impulse-based collision response and arbitrary convex polygons.
stack: JavaScript
order: 8
tile: wide
demo: https://oliverhardi.github.io/js-impulse-physics/
cover: /images/impulsephysics/web/ip0.jpg
images:
  - /images/impulsephysics/web/ip0.jpg
  - /images/impulsephysics/web/ip1.jpg
---

A 2D physics engine built in JavaScript using an impulse-based method for simulating rigid-body dynamics. It supports many shapes, including n-sided irregular convex polygons. Collision detection happens in two phases:

- **Broadphase:** axis-aligned bounding boxes (AABB) for fast preliminary checks
- **Narrowphase:** the Separating Axis Theorem (SAT) for precise detection between convex shapes
