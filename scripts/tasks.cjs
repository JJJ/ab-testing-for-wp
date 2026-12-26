'use strict';

// Keep commands explicit. Only the webpack process needs the legacy OpenSSL provider.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync, rmSync } = require('node:fs');
const compose = ['compose', '-p', 'ab-testing-for-wp-e2e', '-f', 'docker-compose-e2e.yml'];
const mysql = [...compose, 'exec', '-T', 'db_e2e', 'mysql', '-u', 'root', '--password=root_wordpress'];
const args = process.argv.slice(2);

function run(file, argv, options = {}) {
  return execFileSync(file, argv, { stdio: 'inherit', ...options });
}

function webpack(mode, flags, options = {}) {
  return run(process.execPath, ['--openssl-legacy-provider', require.resolve('webpack/bin/webpack.js'), ...flags], {
    env: { ...process.env, NODE_ENV: mode },
    ...options,
  });
}

function task(name) {
  switch (name) {
    case 'build': return webpack('production', args);
    case 'dev': return webpack('development', ['--watch', ...args]);
    case 'analyze':
      return writeFileSync('stats.json', webpack('development', ['--json'], {
        stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 128 * 1024 * 1024,
      }));
    case 'clean':
      rmSync('dist', { recursive: true, force: true });
      return rmSync('ab-testing-for-wp.zip', { force: true });
    case 'lint': return run('eslint', ['**/*.ts', '**/*.tsx', '**/*.js', ...args]);
    case 'tsc': return run('tsc', args);
    case 'composer': return run('composer', ['dump-autoload']);
    case 'bump-version': return run('bash', ['scripts/bump.sh']);
    case 'e2e:open': return run('cypress', ['open', ...args]);
    case 'e2e:run': return run('cypress', ['run', ...args]);
    case 'e2e:docker-compose': return run('docker', [...compose, ...args]);
    case 'e2e:down': return run('docker', [...compose, 'down', '-v']);
    case 'e2e:up': return run('docker', [...compose, 'up', '-d']);
    case 'e2e:wipe-db':
      return run('docker', [...mysql, '-e', 'DROP DATABASE wordpress_e2e; CREATE DATABASE wordpress_e2e;']);
    case 'e2e:reset-db':
      return run('docker', [...mysql, 'wordpress_e2e'], {
        stdio: ['pipe', 'inherit', 'inherit'],
        input: readFileSync('cypress/data/wordpress_e2e_2020-04-06.sql'),
      });
    case 'e2e:setup-env':
      task('e2e:down');
      task('e2e:up');
      return run('wait-on', ['http://localhost:9000']);
    default: throw new Error('Unknown project task');
  }
}

if (require.main === module) task(process.env.npm_lifecycle_event);

module.exports = { webpack };
