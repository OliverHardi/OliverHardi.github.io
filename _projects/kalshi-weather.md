---
title: Kalshi Weather Edge
summary: A trading strategy for Kalshi's weather prediction markets, built in Python, that looks for contracts priced away from what the data says they should be. Currently being paper traded.
stack: Python
status: Paper trading · in progress
order: 5
tile: wide
---

A trading strategy for the weather markets on [Kalshi](https://kalshi.com), a regulated prediction-market exchange. These markets settle on real weather outcomes, such as a city's daily high temperature, and their prices can be read as the market's estimate of each outcome's probability.

The strategy is built in Python and looks for an edge: contracts whose price is out of line with the probability estimated from the data. Before any real money is involved, it is being **paper traded**: every trade it would make is logged against live prices and scored once the market settles.

More details and results will follow once the paper-trading period is complete.
