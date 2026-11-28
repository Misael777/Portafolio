---
id: prosthesis-thesis
title: Shoulder prosthesis thesis — details (PUCP, 2024)
target: prosthesis
---
<!-- Fuente: resumen de la tesis LINARES_WARTHON_MISAEL_DAVID_DISEÑO_ARTICULACION.pdf y ModeloFinal.xml (CAD). -->
Thesis: conceptual design of a shoulder prosthetic joint based on parallel robotics, developed with the VDI design methodology at PUCP (Pontificia Universidad Católica del Perú). Advisor: Dante Elías Giordano. Completed October 2024, highest grade.

Actuation: the parallel mechanism uses telescopic pistons as actuators, driven by an electromechanical system. Each actuator is powered by a brushless (BLDC) motor with a transmission-ratio scaling mechanism.

Control: one PID controller per actuator. Feedback comes from an infrared light sensor that measures the length of each actuator and a current sensor on each motor. The electromechanical system responds in under 1 second with a 1 mm steady-state error.

Design requirements were set from ergonomics, cost, angular velocity, load capacity, weight, power supply, autonomy, manufacturing, range of motion, materials and assembly.

Modelling: a mathematical model built in MATLAB with homogeneous transformation matrices, based on the inverse kinematics of the mechanism. Trajectories that emulate shoulder movements were simulated on it. From an anthropometric and kinematic analysis of the shoulder, a geometric configuration was searched to optimise the range of motion. The prosthetic joint reaches 70% of the range of motion of the biological shoulder. This is a design-and-simulation result: no physical prototype was built or tested.

Deliverables: CAD models of the parallel mechanism (Autodesk Inventor; the assembly has five telescopic actuators, five spherical joints, a moving platform and the arm), simulation in Simscape Multibody, and mechanical and electronic drawings for a possible implementation. Total cost, including manufacturing and design, was estimated at S/ 35,400 (Peruvian soles).

Conclusion: parallel mechanisms are an alternative to increase the performance of prostheses, compared with the serial designs that dominate the field.

The portfolio shows an interactive 3D model of the assembly (rotate, zoom, exploded view).

Tesis (resumen en español): diseño conceptual de una articulación protésica de hombro basada en robótica paralela, con metodología VDI. Pistones telescópicos accionados por motores brushless, un PID por actuador con sensor infrarrojo de longitud y sensor de corriente; respuesta menor a 1 s con 1 mm de error en estado estable; 70 % del rango de movimiento del hombro biológico; costo estimado S/ 35,400. Es un resultado de diseño y simulación: no se construyó un prototipo físico. Asesor: Dante Elías Giordano.
