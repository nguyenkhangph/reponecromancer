/**
 * One minimal legacy snippet per codemod rule. Shared by the property tests
 * (engine/codemods.property.test.ts), the mutation check (scripts/mutants.ts)
 * and the live idempotency run on /judge. Pure data: browser-safe.
 *
 * `after` must match the transformed code and `notAfter` must not, so a rule
 * that silently stops editing is caught even if it still reported a finding.
 * Flag-only rules (fs-exists, url-parse, domain-module, callback-to-promise)
 * leave the code alone by design; for them the finding is the behaviour.
 */
export interface RuleFixture {
  path: string;
  input: string;
  /** true when the rule reports but never edits */
  flagOnly?: boolean;
  after?: RegExp;
  notAfter?: RegExp;
}

const EXPRESS = "var express = require('express');\nvar app = express();\n";

export const FIXTURES: Record<string, RuleFixture> = {
  "buffer-constructor": {
    path: "lib/a.js",
    input: "var b = new Buffer('boo', 'utf8');\nvar z = new Buffer(16);\n",
    after: /Buffer\.from\('boo', 'utf8'\)[\s\S]*Buffer\.alloc\(16\)/,
    notAfter: /new Buffer/,
  },
  "util-print": {
    path: "bin/a.js",
    input: "var util = require('util');\nutil.puts('risen');\nutil.print('a', 'b');\n",
    after: /console\.log\('risen'\)[\s\S]*process\.stdout\.write/,
    notAfter: /util\.(puts|print)/,
  },
  "sys-module": {
    path: "lib/a.js",
    input: "var sys = require('sys');\nmodule.exports = sys.inspect;\n",
    after: /require\('util'\)/,
    notAfter: /require\('sys'\)/,
  },
  "os-tmpdir": {
    path: "lib/a.js",
    input: "var os = require('os');\nmodule.exports = os.tmpDir();\n",
    after: /os\.tmpdir\(\)/,
    notAfter: /tmpDir/,
  },
  "global-alias": {
    path: "lib/a.js",
    input: "GLOBAL.VERSION = '1.0.0';\nmodule.exports = GLOBAL.VERSION;\n",
    after: /globalThis\.VERSION/,
    notAfter: /\bGLOBAL\b/,
  },
  "process-eventemitter": {
    path: "lib/a.js",
    input: "var Emitter = process.EventEmitter;\nmodule.exports = new Emitter();\n",
    after: /require\('events'\)\.EventEmitter/,
    notAfter: /process\.EventEmitter/,
  },
  "process-eventemitter-new-call": {
    path: "lib/a.js",
    input: "module.exports = new process.EventEmitter();\n",
    after: /new \(require\('events'\)\.EventEmitter\)\(\)/,
    notAfter: /new require\('events'\)/,
  },
  "process-eventemitter-new-no-parens": {
    path: "lib/a.js",
    input: "var e = new process.EventEmitter;\n",
    after: /new \(require\('events'\)\.EventEmitter\)/,
    notAfter: /new require\('events'\)/,
  },
  "express-create-server": {
    path: "app.js",
    input: "var express = require('express');\nvar app = express.createServer();\nmodule.exports = app;\n",
    after: /var app = express\(\);/,
    notAfter: /createServer/,
  },
  "express-configure": {
    path: "app.js",
    input: EXPRESS + "app.configure(function () {\n  app.set('title', 'ghost');\n});\nmodule.exports = app;\n",
    after: /^app\.set\('title', 'ghost'\);$/m,
    notAfter: /configure/,
  },
  "express-bundled-middleware": {
    path: "app.js",
    input: EXPRESS + "app.use(express.bodyParser());\napp.use(express.logger('dev'));\nmodule.exports = app;\n",
    after: /express\.json\(\)[\s\S]*require\('morgan'\)\('dev'\)/,
    notAfter: /bodyParser|express\.logger/,
  },
  "express-app-router": {
    path: "app.js",
    input: EXPRESS + "app.use(app.router);\nmodule.exports = app;\n",
    notAfter: /app\.router/,
  },
  "express-status-args": {
    path: "app.js",
    input: EXPRESS + "app.get('/x', function (req, res) { res.send(404, 'no'); });\napp.get('/y', function (req, res) { res.send(204); });\nmodule.exports = app;\n",
    after: /res\.status\(404\)\.send\('no'\)[\s\S]*res\.sendStatus\(204\)/,
    notAfter: /res\.send\(\d/,
  },
  "express-app-del": {
    path: "app.js",
    input: EXPRESS + "app.del('/x', function (req, res) { res.end(); });\nmodule.exports = app;\n",
    after: /app\.delete\('\/x'/,
    notAfter: /app\.del\(/,
  },
  "express-req-param": {
    path: "app.js",
    input: EXPRESS + "app.get('/x', function (req, res) { res.end(req.param('name')); });\nmodule.exports = app;\n",
    after: /req\.params\.name \?\? req\.body\?\.name \?\? req\.query\.name/,
    notAfter: /req\.param\(/,
  },
  "express-sendfile": {
    path: "app.js",
    input: EXPRESS + "app.get('/x', function (req, res) { res.sendfile(__dirname + '/index.html'); });\nmodule.exports = app;\n",
    after: /res\.sendFile\(/,
    notAfter: /res\.sendfile\(/,
  },
  "express-path-syntax": {
    path: "app.js",
    input: EXPRESS + "app.get('/users/:id?', function (req, res) { res.end(); });\napp.get('*', function (req, res) { res.end(); });\nmodule.exports = app;\n",
    after: /'\/users\{\/:id\}'[\s\S]*'\/\{\*splat\}'/,
    notAfter: /:id\?|'\*'/,
  },
  "request-to-fetch-shim": {
    path: "lib/a.js",
    input: "var request = require('request');\nmodule.exports = function (cb) { request('http://x', cb); };\n",
    after: /require\('\.\.\/necro-compat\/request\.js'\)/,
    notAfter: /require\('request'\)/,
  },
  "node-uuid-to-crypto": {
    path: "lib/a.js",
    input: "var uuid = require('node-uuid');\nmodule.exports = function () { return uuid.v4(); };\n",
    after: /require\('node:crypto'\)[\s\S]*uuid\.randomUUID\(\)/,
    notAfter: /node-uuid|\.v4\(/,
  },
  "moment-to-dayjs": {
    path: "lib/a.js",
    input: "var moment = require('moment');\nmodule.exports = function (d) { return moment(d).fromNow(); };\n",
    after: /require\('dayjs'\);\nmoment\.extend\(require\('dayjs\/plugin\/relativeTime'\)\)/,
    notAfter: /require\('moment'\)/,
  },
  "left-pad-to-padstart": {
    path: "lib/a.js",
    input: "var leftPad = require('left-pad');\nmodule.exports = function (n) { return leftPad(n, 4, 0); };\n",
    after: /String\(n\)\.padStart\(4, String\(0 \?\? ' '\)\)/,
    notAfter: /left-pad|leftPad/,
  },
  "mkdirp-to-fs": {
    path: "lib/a.js",
    input: "var mkdirp = require('mkdirp');\nmodule.exports = function (d) { mkdirp.sync(d); };\n",
    after: /require\('node:fs'\)\.mkdirSync\(d, \{ recursive: true \}\)/,
    notAfter: /mkdirp/,
  },
  "rimraf-to-fs": {
    path: "lib/a.js",
    input: "var rimraf = require('rimraf');\nmodule.exports = function (d) { rimraf.sync(d); };\n",
    after: /require\('node:fs'\)\.rmSync\(d, \{ recursive: true, force: true \}\)/,
    notAfter: /rimraf/,
  },
  "optimist-to-yargs-parser": {
    path: "bin/a.js",
    input: "var argv = require('optimist').argv;\nmodule.exports = argv._;\n",
    after: /require\('yargs-parser'\)\(process\.argv\.slice\(2\)\)/,
    notAfter: /optimist/,
  },
  "jquery-bind-to-on": {
    path: "src/w.js",
    input: "$(el).bind('click', go);\n$(el).unbind('click');\nvar f = go.bind(this);\n",
    after: /\$\(el\)\.on\('click', go\)[\s\S]*\$\(el\)\.off\('click'\)[\s\S]*go\.bind\(this\)/,
    notAfter: /\$\(el\)\.(un)?bind\(/,
  },
  "jquery-delegate-to-on": {
    path: "src/w.js",
    input: "$(list).delegate('a', 'click', go);\n$('.item').live('mouseenter', hover);\n",
    after: /\$\(list\)\.on\('click', 'a', go\)[\s\S]*\$\(document\)\.on\('mouseenter', '\.item', hover\)/,
    notAfter: /delegate|\.live\(/,
  },
  "jquery-size-to-length": {
    path: "src/w.js",
    input: "if ($('.x').size() === 0) { $('body').append('<i>'); }\n",
    after: /\$\('\.x'\)\.length === 0/,
    notAfter: /\.size\(\)/,
  },
  "jquery-browser": {
    path: "src/w.js",
    input: "var old = jQuery.browser.msie;\nwindow.slow = $.browser.version;\n",
    after: /var old = false[\s\S]*window\.slow = undefined/,
    notAfter: /= (jQuery|\$)\.browser\./,
  },
  "jquery-static-utils": {
    path: "src/w.js",
    input: "var s = $.trim(name);\nvar a = $.isArray(xs);\nvar t = $.now();\n",
    after: /String\(name \?\? ''\)\.trim\(\)[\s\S]*Array\.isArray\(xs\)[\s\S]*Date\.now\(\)/,
    notAfter: /\$\.(trim|isArray|now)\(/,
  },
  "fs-exists": {
    path: "lib/a.js",
    input: "var fs = require('fs');\nfs.exists('x', function (ok) { console.log(ok); });\n",
    flagOnly: true,
  },
  "url-parse": {
    path: "lib/a.js",
    input: "var url = require('url');\nmodule.exports = url.parse('http://x/y').pathname;\n",
    flagOnly: true,
  },
  "domain-module": {
    path: "lib/a.js",
    input: "var domain = require('domain');\nmodule.exports = domain.create();\n",
    flagOnly: true,
  },
  "callback-to-promise": {
    path: "lib/a.js",
    input: "var fs = require('fs');\nfs.readFile('x', function (err, data) { if (err) { throw err; } });\n",
    flagOnly: true,
  },
};

/** Every fixture concatenated per path: a bigger, mixed corpus for property runs. */
export function fixtureCorpus(): Array<{ path: string; input: string }> {
  return Object.values(FIXTURES).map((f) => ({ path: f.path, input: f.input }));
}

export interface FixtureOutcome {
  code: string;
  findings: Array<{ rule: string; fixed: boolean }>;
}

/**
 * Problems with one rule's fixture outcome; empty means the rule behaved.
 * `outputOnly` ignores findings so the mutation check can prove that the code
 * assertions alone catch a disabled rule.
 */
export function fixtureProblems(rule: string, f: RuleFixture, out: FixtureOutcome, outputOnly = false): string[] {
  const problems: string[] = [];
  const hits = out.findings.filter((x) => x.rule === rule);
  if (!outputOnly) {
    if (!hits.length) problems.push(`no ${rule} finding`);
    if (f.flagOnly && hits.some((h) => h.fixed)) problems.push(`${rule} is flag-only but reported fixed`);
    if (!f.flagOnly && hits.length && !hits.some((h) => h.fixed)) problems.push(`${rule} reported but not fixed`);
  }
  if (f.flagOnly && out.code !== f.input) problems.push(`${rule} is flag-only but changed the code`);
  if (f.after && !f.after.test(out.code)) problems.push(`output does not match ${f.after}`);
  if (f.notAfter && f.notAfter.test(out.code)) problems.push(`output still matches ${f.notAfter}`);
  return problems;
}
