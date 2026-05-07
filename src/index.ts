#!/usr/bin/env tsx
import chalk from 'chalk';
import { loadAll } from './loaders/index.js';
import { mainLoop } from './ui.js';

console.log(chalk.bold('pkgtool') + chalk.dim(' — loading packages...'));

const { packages, errors } = await loadAll();

await mainLoop(packages, errors);
