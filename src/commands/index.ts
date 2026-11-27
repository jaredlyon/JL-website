import { commands as core } from './core';
import { commands as text } from './eggs-text';
import { commands as programs } from './eggs-programs';
import { commands as minesweeper } from './minesweeper';
import type { CommandSpec } from '../types';

export const allCommands: CommandSpec[] = [...core, ...text, ...programs, ...minesweeper];
