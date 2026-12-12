'use strict';

/**
 * 备份源码到 source 分支
 *
 * 用法：hexo b  /  hexo backup
 *
 * 为什么不用 hexo-git-backup：
 * 该插件写死执行 `git push <remote> master:<branch> --force`，
 * 而本站 master 分支存放的是生成的站点 HTML，一旦推送成功会覆盖 source 源码分支。
 * 此脚本改为推当前分支（校验必须是 source）到 origin/source，不做 force。
 */

const { execFileSync } = require('child_process');

const SOURCE_BRANCH = 'source';
const REMOTE = 'origin';

function git(args, opts = {}) {
  return execFileSync('git', args, {
    cwd: hexo.base_dir,
    encoding: 'utf8',
    stdio: opts.stdio || 'pipe'
  }).trim();
}

function gitQuiet(args) {
  try {
    return { ok: true, out: git(args) };
  } catch (err) {
    return {
      ok: false,
      out: ((err.stdout || '') + (err.stderr || '')).trim()
    };
  }
}

function stamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

hexo.extend.console.register(
  'backup',
  '备份源码到 source 分支',
  { alias: 'b' },
  function () {
    const log = this.log;

    // 1. 校验分支，避免在 master 等分支上误推站点内容
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
    if (branch !== SOURCE_BRANCH) {
      log.error(`当前分支是 ${branch}，不是 ${SOURCE_BRANCH}，已中止备份。`);
      log.error(`请先执行：git checkout ${SOURCE_BRANCH}`);
      return;
    }

    // 2. 暂存并提交
    gitQuiet(['add', '-A']);
    const status = git(['status', '--porcelain']);
    if (status) {
      const r = gitQuiet(['commit', '-m', `backup: ${stamp()}`]);
      if (!r.ok) {
        log.error('提交失败：');
        log.error(r.out);
        return;
      }
      log.info('已提交本地改动');
    } else {
      log.info('工作区没有改动，跳过提交');
    }

    // 3. 推送（不 force）
    const push = gitQuiet(['push', REMOTE, `${SOURCE_BRANCH}:${SOURCE_BRANCH}`]);
    if (!push.ok) {
      log.error('推送失败：');
      log.error(push.out);
      return;
    }
    log.info(push.out || `已推送到 ${REMOTE}/${SOURCE_BRANCH}`);
    log.info('备份完成');
  }
);
