import { EMAIL, HOME, type CommandSpec, type Ctx, type Line } from '../types';

const fortunes = [
  'The model was right. The eval was wrong. (It is never this.)',
  'A grounded claim is worth two hallucinations.',
  'It works on my DGX Spark.',
  '100% test coverage means 100% of the lines ran, not that they were right.',
  'Tule fog: visibility zero, confidence high.',
  'Never deploy on a Friday. Deploy on a Thursday night like an adult.',
  "The fastest code is the code you didn't write.",
  '10% sweet is the correct amount of sweet.',
  "If the agent says it's done, check.",
  'There are two hard problems: cache invalidation, naming things, and off-by-one errors.',
];


async function makeBoba(ctx: Ctx): Promise<void> {
  await ctx.stream([
    "make: Entering directory '/home/jared/kitchen'",
    '  steeping hojicha ............ done',
    '  milk ........................ done',
    '  sweetness 10% ............... done',
    '  ice 70% ..................... done',
    '  honey boba .................. done',
    '1 x hojicha milk tea, 10% sweet, 70% ice, honey boba',
    '(ex-shift lead: 500-1,200 drinks a day)',
  ], 150);
  ctx.secret('boba');
}

function cowsay(ctx: Ctx, text: string): void {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(/\s+/u)) {
    if (row && [...row].length + [...word].length + 1 > 40) {
      rows.push(row);
      row = '';
    }
    const chars = [...word];
    while (chars.length > 40) rows.push(chars.splice(0, 40).join(''));
    row += (row && chars.length ? ' ' : '') + chars.join('');
  }
  if (row) rows.push(row);
  const width = Math.max(...rows.map((line) => [...line].length));
  ctx.print(' ' + '_'.repeat(width + 2));
  rows.forEach((line, index) => {
    const left = rows.length === 1 ? '<' : index === 0 ? '/' : index === rows.length - 1 ? '\\' : '|';
    const right = rows.length === 1 ? '>' : index === 0 ? '\\' : index === rows.length - 1 ? '/' : '|';
    ctx.print(`${left} ${line}${' '.repeat(width - [...line].length)} ${right}`);
  });
  ctx.print(' ' + '-'.repeat(width + 2));
  [
    '        \\   ^__^',
    '         \\  (oo)\\_______',
    '            (__)\\       )\\/\\',
    '                ||----w |',
    '                ||     ||',
  ].forEach((line) => ctx.print(line));
}

export const hiddenFiles: Record<string, Line[]> = {
  [`${HOME}/.bash_history`]: [
    'git push --force',
    "git push --force-with-lease   # we don't talk about the first one",
    'how to exit vim',
    "ssh spark 'nvidia-smi'",
    'python train.py --epochs 1    # just to see if it runs',
    'python train.py --epochs 400',
    'omp "fix it"',
    'omp "no, the other it"',
    'make boba',
    'rm -rf node_modules && npm install',
    'history -c',
  ],
  [`${HOME}/.plan`]: [
    "1. finish the master's (December 2026)",
    '2. buy a second DGX Spark',
    '3. sleep',
  ],
  [`${HOME}/.vimrc`]: ['" TODO: learn vim'],
  [`${HOME}/.secrets`]: [
    "there's nothing here. the real secret was the commands you found along the way.",
    '(try: secrets)',
  ],
};

export const commands: CommandSpec[] = [
  {
    name: 'sudo',
    async run(ctx, args, raw) {
      if (args.join(' ') === 'make me a sandwich') {
        ctx.print('Okay.');
      } else if (ctx.state.isRoot()) {
        await ctx.run(raw.trimStart().replace(/^\S+\s*/, ''));
      } else {
        ctx.print(`[sudo] password for ${ctx.state.user()}:`);
        ctx.print(`${ctx.state.user()} is not in the sudoers file. This incident will be reported.`);
      }
      ctx.secret('sudo');
    },
  },
  {
    name: 'make',
    async run(ctx, args) {
      if (args.join(' ') === 'me a sandwich') {
        ctx.print('What? Make it yourself.');
      } else if (args[0] === 'boba') {
        await makeBoba(ctx);
      } else if (!args.length) {
        ctx.print('make: *** No targets specified and no makefile found.  Stop.');
      } else {
        ctx.print(`make: *** No rule to make target '${args[0]}'. Try 'boba'.`);
      }
    },
  },
  { name: 'boba', run: makeBoba },
  {
    name: 'fortune',
    run(ctx) {
      ctx.print(fortunes[Math.floor(ctx.random() * fortunes.length)]);
      ctx.secret('fortune');
    },
  },
  {
    name: 'cowsay',
    run(ctx, args) {
      cowsay(ctx, args.join(' ').trim() || fortunes[Math.floor(ctx.random() * fortunes.length)]);
      ctx.secret('cowsay');
    },
  },
  {
    name: 'git',
    run(ctx, args) {
      if (args[0] === 'log') {
        [
          'a3f9c21 (HEAD -> main) fix: stop putting League of Legends on my resume',
          '9d2e7b0 feat: take 2nd place at an SF Tech Week hackathon with Company Brain',
          '5c1a8f4 feat: merge 15 PRs into oh-my-pi',
          '4f6a2c8 feat(capstone): generate synthetic COPD patients six different ways',
          'e7b3d19 feat: join Neptune Ops as ML/AI Engineer',
          'b8d0e53 feat: start MS in Data Science at UC Irvine',
          'c6e4b70 docs: publish a FAIR data management paper in Frontiers in Immunology',
          '7d1c3a9 feat: co-op at the MIT BioMicro Center',
          '0e8f5b2 feat: become head TA for Database Design',
          'f3a7d64 feat: join Northeastern Electric Racing',
          '8e2d4f7 feat: lead shifts at a boba shop (500-1,200 drinks a day)',
          '6a0b3c5 init: build first PC',
        ].forEach((line) => ctx.print(line));
        ctx.secret('gitlog');
      } else if (args[0] === 'status') {
        ctx.print('On branch main');
        ctx.print('nothing to commit, working tree clean (for once)');
      } else if (args[0] === 'blame') {
        ctx.print('It was the agent.');
      } else {
        ctx.print(`git: '${args[0] ?? ''}' is not a git command here. Try: git log`);
      }
    },
  },
  {
    name: 'calfog',
    run(ctx) {
      [
        'CalFog · Central Valley tule fog outlook (demo output, not live data)',
        '  station  visibility  confidence',
        '  KFAT     1/8 mi      high',
        '  KBFL     1/4 mi      high',
        '  KVIS     1/8 mi      high',
        '  KHJO     what road   very high',
        '  KMAE     1/2 mi      medium',
        "forecast: fog. It's the Central Valley in winter.",
      ].forEach((line) => ctx.print(line));
      ctx.print([{ text: 'the real project: projects/calfog.md', cmd: 'cat projects/calfog.md' }]);
      ctx.secret('calfog');
    },
  },
  {
    name: 'nvidia-smi',
    run(ctx) {
      const now = ctx.now();
      const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.getDay()];
      const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][now.getMonth()];
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
      ctx.print(`${weekday} ${month} ${String(now.getDate()).padStart(2, ' ')} ${time} ${now.getFullYear()}`);
      [
        '+-----------------------------------------------------------------------------+',
        '| NVIDIA-SMI (jare-dev edition)                                               |',
        '|-------------------------------+----------------------+----------------------+',
        '| GPU  Name                     | Memory-Usage         | GPU-Util             |',
        '|   0  NVIDIA GB10 (DGX Spark)  | 121034MiB / 131072MiB|     97%              |',
        '+-------------------------------+----------------------+----------------------+',
        '| Processes:                                              GPU Memory          |',
        '|   1337  vllm serve qwen-27b (the writer)                  71204MiB          |',
        '|   2048  calfog shadow-eval (still foggy)                   9318MiB          |',
        '|   3141  chrome --type=gpu-process (3 tabs)                40000MiB          |',
        "|   4242  minecraft-server (not a GPU job; won't leave)       512MiB          |",
        '+-----------------------------------------------------------------------------+',
      ].forEach((line) => ctx.print(line));
      ctx.secret('nvidia-smi');
    },
  },
  {
    name: 'omp',
    aliases: ['claude'],
    async run(ctx) {
      await ctx.stream([
        'omp v99.0 · model: definitely-not-biased-1',
        '> evaluate candidate: jared lyon',
        '',
        '● Reading resume.pdf (2 pages, barely)',
        '● Reading projects/ (13 entries)',
        '● Spawning 3 subagents to argue about it',
        '  ├ scout: "he merged 15 PRs into me. recusing myself."',
        '  ├ reviewer: "100% coverage gates. suspicious. approve."',
        '  └ critic: "no notes. this has never happened before."',
        '● Running hire.test.ts ... 1 passed',
        '',
        [{ text: 'Verdict: strong hire.', style: 'bright' }],
        'Confidence: high (I may be biased; he fixes my bugs).',
        [{ text: 'Next step: hire jared', cmd: 'hire jared' }],
      ], 350);
      ctx.secret('omp');
    },
  },
  {
    name: 'hire',
    run(ctx) {
      [
        'Excellent decision.',
        `  Email     ${EMAIL}`,
        '  Resume    resume.pdf',
        '  LinkedIn  linkedin.com/in/jaredalyon',
        'Opening your mail client...',
      ].forEach((line) => ctx.print(line));
      ctx.system.openUrl(`mailto:${EMAIL}?subject=Let's%20talk`);
      ctx.secret('hire');
    },
  },
  {
    name: 'theme',
    run(ctx, args) {
      if (args.length !== 1 || (args[0] !== 'light' && args[0] !== 'dark')) {
        ctx.print('usage: theme light|dark');
        return;
      }
      ctx.state.setTheme(args[0]);
      ctx.secret('theme');
    },
  },
  {
    name: 'crt',
    run(ctx) {
      const on = !ctx.state.crt();
      ctx.state.setCrt(on);
      ctx.print(on
        ? 'CRT mode on. Font: IBM VGA 8x16 from The Ultimate Oldschool PC Font Pack by VileR (CC BY-SA 4.0). Run crt again to turn it off.'
        : 'CRT mode off.');
      ctx.secret('crt');
    },
  },
];
