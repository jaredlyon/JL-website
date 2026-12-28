import type { AppFactory, AppWindowSpec, Content, WindowKey } from '../types';
import { wordpadApp } from './wordpad';
import { explorerApp } from './explorer';
import { computerApp } from './computer';
import { skillsApp } from './skills';
import { contactApp } from './contact';
import { ieApp } from './ie';
import { recycleApp } from './recycle';
import { imageApp } from './image';
import { terminalApp } from './terminal';
import { winampApp } from './winamp';
import { minesweeperApp } from './minesweeper';
import { galleryApp } from './gallery';
import { runApp } from './run';
import { findApp } from './find';
import { helpApp } from './help';
import { photosApp } from './photos';
import { filmsApp } from './films';
import { defragApp } from './defrag';
import { sysmonApp } from './sysmon';
import { notepadApp } from './notepad';
import { displayApp } from '../display';

const factories: readonly AppFactory[] = [wordpadApp, explorerApp, computerApp, skillsApp, contactApp, ieApp, recycleApp, imageApp, terminalApp, winampApp, minesweeperApp, galleryApp, runApp, findApp, helpApp, photosApp, filmsApp, defragApp, sysmonApp, notepadApp, displayApp];

export function resolveApp(key: WindowKey, content: Content): AppWindowSpec | null {
  for (const factory of factories) {
    const spec = factory(key, content);
    if (spec) return spec;
  }
  return null;
}
