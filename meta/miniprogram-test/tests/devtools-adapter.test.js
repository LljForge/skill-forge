const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const skillRoot = require('./skill-root');

const {
  createDevtoolsAdapter,
  findAvailablePort,
  isPortAvailable,
} = require(path.join(skillRoot, 'scripts/runtime/devtools-adapter'));

function createPortServerDouble({ errorCode } = {}) {
  let errorListener;
  return {
    listenOptions: null,
    unref() {},
    once(event, listener) {
      if (event === 'error') errorListener = listener;
    },
    listen(options, listener) {
      this.listenOptions = options;
      queueMicrotask(() => {
        if (errorCode) {
          const error = new Error(errorCode);
          error.code = errorCode;
          errorListener(error);
        } else {
          listener();
        }
      });
    },
    close(listener) {
      listener();
    },
  };
}

test('端口探测只绑定本地回环地址并正常释放', async () => {
  const server = createPortServerDouble();
  const available = await isPortAvailable(9420, { serverFactory: () => server });

  assert.equal(available, true);
  assert.deepEqual(server.listenOptions, {
    port: 9420,
    host: '127.0.0.1',
    exclusive: true,
  });
});

test('只有端口占用才继续扫描，权限拒绝立即失败', async () => {
  const scanned = [];
  const available = await findAvailablePort(9420, 3, {
    probePort: async (port, options) => {
      scanned.push([port, options.host]);
      return port === 9421;
    },
  });
  assert.equal(available, 9421);
  assert.deepEqual(scanned, [[9420, '127.0.0.1'], [9421, '127.0.0.1']]);

  const deniedServer = createPortServerDouble({ errorCode: 'EPERM' });
  await assert.rejects(
    isPortAvailable(9420, { serverFactory: () => deniedServer }),
    (error) => {
      assert.equal(error.code, 'AUTOMATION_PORT_PERMISSION_DENIED');
      assert.equal(error.category, 'environment-permission');
      assert.match(error.message, /本地回环套接字权限/);
      return true;
    },
  );

  const occupiedServer = createPortServerDouble({ errorCode: 'EADDRINUSE' });
  assert.equal(await isPortAvailable(9420, { serverFactory: () => occupiedServer }), false);
});

test('开发者工具 Adapter 隐藏连接、元素操作、截图和关闭细节', async () => {
  const calls = [];
  const reportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-'));
  const selectorButton = {
    tap: async () => calls.push(['selectorTap']),
    input: async (value) => calls.push(['input', value]),
    text: async () => '选择器按钮',
  };
  const textButton = {
    tap: async () => calls.push(['textTap']),
    input: async (value) => calls.push(['textInput', value]),
    text: async () => '确认绑定',
  };
  const successText = {
    tap: async () => {},
    input: async () => {},
    text: async () => '绑定成功',
  };
  const page = {
    $: async (selector) => (['#account', '.card-item'].includes(selector) ? selectorButton : null),
    $$: async (selector) => (selector === 'view' ? [textButton, successText] : []),
    setData: async (data) => calls.push(['setData', data]),
  };
  const miniProgram = {
    callWxMethod: async (method, payload) => calls.push(['wx', method, payload]),
    currentPage: async () => page,
    screenshot: async ({ path: screenshotPath }) => {
      calls.push(['screenshot', screenshotPath]);
      fs.writeFileSync(screenshotPath, 'png');
    },
    close: async () => calls.push(['close']),
  };
  const automator = {
    launch: async (options) => {
      calls.push(['launch', options]);
      return miniProgram;
    },
  };
  const adapter = createDevtoolsAdapter({
    automator,
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    cliSource: 'standard',
    reportDir,
    portResolver: async () => 9427,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  assert.equal(adapter.kind, 'devtools');
  assert.equal(adapter.devtoolsCliSource, 'standard');
  assert.deepEqual(adapter.runtimeConfiguration, { routeSettleMs: 0 });
  await adapter.start();
  await adapter.open('/pages/bank-card/create');
  await adapter.arrangePageData({ showAddCardDialog: true });
  await adapter.tap('确认绑定');
  await adapter.commit('.card-item', { commitId: 'bind-bank-card' });
  await adapter.fill('#account', 'sensitive-card-runtime-value');
  await adapter.expectText('绑定成功');
  await adapter.expectVisible('.card-item');
  const screenshot = await adapter.screenshot('result');
  await adapter.stop();

  assert.deepEqual(calls[0], ['launch', {
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    projectPath: '/example/miniprogram',
    port: 9427,
    timeout: 1000,
  }]);
  assert.equal(calls.filter(([name]) => name === 'launch').length, 1);
  assert.ok(calls.some(([name, method]) => name === 'wx' && method === 'reLaunch'));
  assert.ok(calls.some(([name, data]) => name === 'setData' && data.showAddCardDialog === true));
  assert.ok(calls.some(([name]) => name === 'textTap'));
  assert.equal(calls.filter(([name]) => name === 'selectorTap').length, 1);
  assert.ok(calls.some(([name, value]) => name === 'input' && value === 'sensitive-card-runtime-value'));
  assert.equal(calls.filter(([name]) => name === 'close').length, 1);
  assert.equal(screenshot, 'screenshots/result.png');
  assert.ok(fs.existsSync(path.join(reportDir, screenshot)));
});

test('启动端口在探测后被占用时换用下一个可用端口', async () => {
  const resolverInputs = [];
  const launchPorts = [];
  const miniProgram = { close: async () => {} };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async ({ port }) => {
        launchPorts.push(port);
        if (launchPorts.length === 1) {
          throw new Error(`Port ${port} is in use, please specify another port`);
        }
        return miniProgram;
      },
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async (startPort = 9420) => {
      resolverInputs.push(startPort);
      return startPort;
    },
    timeoutMs: 1000,
  });

  await adapter.start();
  await adapter.stop();

  assert.deepEqual(resolverInputs, [9420, 9421]);
  assert.deepEqual(launchPorts, [9420, 9421]);
});

test('启动端口连续两次被占用时停止并保留第二次错误', async () => {
  const launchPorts = [];
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async ({ port }) => {
        launchPorts.push(port);
        throw new Error(`Port ${port} is in use, please specify another port`);
      },
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async (startPort = 9420) => startPort,
    timeoutMs: 1000,
  });

  await assert.rejects(
    adapter.start(),
    (error) => error.message === 'Port 9421 is in use, please specify another port',
  );
  assert.deepEqual(launchPorts, [9420, 9421]);
});

test('运行时数据选择支持嵌套组件的精确与唯一尾号匹配', async () => {
  const taps = [];
  const item = (text, name) => ({
    text: async () => text,
    tap: async () => taps.push(name),
  });
  const cardItems = [item('尾号 9182', 'card-9182'), item('尾号 4471', 'card-4471')];
  const productItems = [item('稳健产品 A', 'product-a'), item('成长产品 B', 'product-b')];
  const nested = (selector, children) => ({
    $$: async (actual) => (actual === selector ? children : []),
  });
  const page = {
    $$: async (selector) => {
      if (selector === '.card-list') {
        return [nested('.card-item', [nested('.card-number', [cardItems[0]]), nested('.card-number', [cardItems[1]])])];
      }
      if (selector === 'van-picker') {
        return [nested('.van-picker__column', [nested('.van-picker-column__item', productItems)])];
      }
      return [];
    },
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({ currentPage: async () => page, close: async () => {} }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9460,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 5,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.tapByRuntimeData(
    ['.card-list', '.card-item', '.card-number'],
    '9182',
    { dataKey: 'bankCardSuffix', match: 'suffix' },
  );
  await adapter.tapByRuntimeData(
    ['van-picker', '.van-picker__column', '.van-picker-column__item'],
    '成长产品 B',
    { dataKey: 'productName', match: 'exact' },
  );
  await adapter.stop();

  assert.deepEqual(taps, ['card-9182', 'product-b']);
});

test('运行时数据选择零匹配时有界失败且错误不泄露真实值', async () => {
  const secret = '敏感运行时产品名';
  let reads = 0;
  let taps = 0;
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          reads += 1;
          return { $$: async () => [] };
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9461,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.tapByRuntimeData(['.product'], secret, { dataKey: 'productName', match: 'exact' }),
    (error) => {
      assert.equal(error.code, 'RUNTIME_DATA_ELEMENT_NOT_FOUND');
      assert.equal(error.category, 'automation');
      assert.doesNotMatch(error.message, new RegExp(secret));
      return true;
    },
  );
  await adapter.stop();

  assert.ok(reads >= 1);
  assert.equal(taps, 0);
});

test('automator 选择器查询和文本读取永不返回时 Adapter 自身有界失败', async () => {
  const never = () => new Promise(() => {});
  const sensitiveRuntimeValue = 'sensitive-runtime-value';

  async function assertAdapterReadTimeout(page, port) {
    const adapter = createDevtoolsAdapter({
      automator: {
        launch: async () => ({
          currentPage: async () => page,
          close: async () => {},
        }),
      },
      projectPath: '/example/miniprogram',
      cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
      reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
      portResolver: async () => port,
      timeoutMs: 20,
      routeSettleMs: 0,
      assertionTimeoutMs: 5,
      assertionPollMs: 1,
    });
    await adapter.start();
    try {
      await assert.rejects(
        Promise.race([
          adapter.tapByRuntimeData(
            ['van-field'],
            sensitiveRuntimeValue,
            { dataKey: 'testDataKey', match: 'exact' },
          ),
          new Promise((resolve, reject) => {
            setTimeout(() => {
              const error = new Error('测试外部守卫先于 Adapter 超时');
              error.code = 'TEST_EXTERNAL_TIMEOUT';
              reject(error);
            }, 100);
          }),
        ]),
        (error) => {
          assert.equal(error.code, 'AUTOMATION_READ_TIMEOUT');
          assert.equal(error.category, 'automation');
          assert.doesNotMatch(error.message, new RegExp(sensitiveRuntimeValue));
          return true;
        },
      );
    } finally {
      await adapter.stop();
    }
  }

  await assertAdapterReadTimeout({
    $$: async () => never(),
  }, 9468);
  await assertAdapterReadTimeout({
    $$: async () => [{
      text: async () => never(),
    }],
  }, 9469);
});

test('交互触发页面切换时文本断言放弃过渡页并重新读取当前页', async () => {
  let cardTapped = false;
  let currentPageReadsAfterTap = 0;
  const cardElement = {
    text: async () => '测试选项 2468',
    tap: async () => {
      cardTapped = true;
    },
  };
  const bankPage = {
    path: '/pages/bank-card/select',
    $$: async () => [{
      $$: async () => [{
        $$: async () => [cardElement],
      }],
    }],
  };
  const transitionPage = {
    path: '/pages/sign/index',
    $$: async () => new Promise(() => {}),
  };
  const signPageText = { text: async () => '办理签约' };
  const stableSignPage = {
    path: '/pages/sign/index',
    $$: async (selector) => (selector === 'view' ? [signPageText] : []),
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          if (!cardTapped) return bankPage;
          currentPageReadsAfterTap += 1;
          return currentPageReadsAfterTap === 1 ? transitionPage : stableSignPage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-navigation-transition-')),
    portResolver: async () => 9470,
    timeoutMs: 20,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.tapByRuntimeData(
    ['.card-list', '.card-item', '.card-content'],
    '2468',
    { dataKey: 'selectionSuffix', match: 'suffix' },
  );
  await adapter.expectText('办理签约');
  await adapter.stop();

  assert.ok(currentPageReadsAfterTap >= 2);
});

test('页面切换后的嵌套选择器动作重新取得稳定当前页', async () => {
  let currentPageReads = 0;
  let taps = 0;
  const transitionPage = {
    $$: async () => new Promise(() => {}),
  };
  const button = {
    tap: async () => {
      taps += 1;
    },
  };
  const stablePage = {
    $$: async () => [{
      $$: async () => [button],
    }],
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          currentPageReads += 1;
          return currentPageReads === 1 ? transitionPage : stablePage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-selector-transition-')),
    portResolver: async () => 9471,
    timeoutMs: 20,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.tapBySelectorPath(['van-dialog', 'button']);
  await adapter.stop();

  assert.ok(currentPageReads >= 2);
  assert.equal(taps, 1);
});

test('多层选择器读取不得越过断言总期限后再执行点击', async () => {
  let taps = 0;
  const delayed = (value) => new Promise((resolve) => {
    setTimeout(() => resolve(value), 20);
  });
  const button = {
    tap: async () => {
      taps += 1;
    },
  };
  const thirdLayer = {
    $$: async () => delayed([button]),
  };
  const secondLayer = {
    $$: async () => delayed([thirdLayer]),
  };
  const page = {
    $$: async () => delayed([secondLayer]),
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => page,
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-selector-deadline-')),
    portResolver: async () => 9475,
    timeoutMs: 100,
    readAttemptTimeoutMs: 35,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.tapBySelectorPath(['first-level', 'second-level', 'button']),
    (error) => error.code === 'AUTOMATION_READ_TIMEOUT',
  );
  await adapter.stop();

  assert.equal(taps, 0);
});

test('页面切换后的运行时数据选择重新读取页面且只点击一次', async () => {
  let currentPageReads = 0;
  let taps = 0;
  const transitionPage = {
    $$: async () => new Promise(() => {}),
  };
  const card = {
    text: async () => '测试选项 2468',
    tap: async () => {
      taps += 1;
    },
  };
  const stablePage = {
    $$: async () => [{
      $$: async () => [card],
    }],
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          currentPageReads += 1;
          return currentPageReads === 1 ? transitionPage : stablePage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-runtime-data-transition-')),
    portResolver: async () => 9472,
    timeoutMs: 20,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.tapByRuntimeData(
    ['.card-item', '.card-content'],
    '2468',
    { dataKey: 'selectionSuffix', match: 'suffix' },
  );
  await adapter.stop();

  assert.ok(currentPageReads >= 2);
  assert.equal(taps, 1);
});

test('页面切换期间 currentPage 挂起后重新读取稳定页面', async () => {
  let currentPageReads = 0;
  const expected = { text: async () => '页面已稳定' };
  const stablePage = {
    $$: async (selector) => (selector === 'view' ? [expected] : []),
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          currentPageReads += 1;
          if (currentPageReads === 1) return new Promise(() => {});
          return stablePage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-current-page-transition-')),
    portResolver: async () => 9473,
    timeoutMs: 20,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.expectText('页面已稳定');
  await adapter.stop();

  assert.ok(currentPageReads >= 2);
});

test('越过过渡页后稳定页面缺少文本时返回断言失败', async () => {
  let currentPageReads = 0;
  const transitionPage = {
    $$: async () => new Promise(() => {}),
  };
  const stablePage = {
    $$: async () => [],
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          currentPageReads += 1;
          return currentPageReads === 1 ? transitionPage : stablePage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-missing-after-transition-')),
    portResolver: async () => 9474,
    timeoutMs: 20,
    routeSettleMs: 0,
    assertionTimeoutMs: 80,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.expectText('不存在的文案'),
    (error) => error.code === 'ASSERTION_TEXT_NOT_FOUND',
  );
  await adapter.stop();

  assert.ok(currentPageReads >= 2);
});

test('运行时数据选择多匹配时点击前失败关闭且错误不泄露真实值', async () => {
  const secret = '9182';
  let taps = 0;
  const duplicate = () => ({
    text: async () => `尾号 ${secret}`,
    tap: async () => { taps += 1; },
  });
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => ({
          $$: async (selector) => (selector === '.card-number' ? [duplicate(), duplicate()] : []),
        }),
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9462,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.tapByRuntimeData(['.card-number'], secret, { dataKey: 'bankCardSuffix', match: 'suffix' }),
    (error) => {
      assert.equal(error.code, 'RUNTIME_DATA_ELEMENT_AMBIGUOUS');
      assert.equal(error.category, 'automation');
      assert.doesNotMatch(error.message, new RegExp(secret));
      return true;
    },
  );
  await adapter.stop();

  assert.equal(taps, 0);
});

test('页面传入自定义组件的 slot 内容从声明页祖先查询而不穿过组件内部', async () => {
  let taps = 0;
  const cardContent = {
    text: async () => '示例银行 储蓄卡 ****9868',
    tap: async () => { taps += 1; },
  };
  const swipeCell = { $$: async () => [] };
  const cardItem = {
    $$: async (selector) => {
      if (selector === 'van-swipe-cell') return [swipeCell];
      if (selector === '.card-content') return [cardContent];
      return [];
    },
  };
  const cardList = { $$: async (selector) => (selector === '.card-item' ? [cardItem] : []) };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => ({
          $$: async (selector) => (selector === '.card-list' ? [cardList] : []),
        }),
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9463,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.tapByRuntimeData(
      ['.card-list', '.card-item', 'van-swipe-cell', '.card-content'],
      '9868',
      { dataKey: 'bankCardSuffix', match: 'suffix' },
    ),
    (error) => error.code === 'RUNTIME_DATA_ELEMENT_NOT_FOUND',
  );
  await adapter.tapByRuntimeData(
    ['.card-list', '.card-item', '.card-content'],
    '9868',
    { dataKey: 'bankCardSuffix', match: 'suffix' },
  );
  await adapter.stop();

  assert.equal(taps, 1);
});

test('选择器路径动作穿透嵌套组件并操作唯一的原生目标', async () => {
  const calls = [];
  const nativeElement = (name) => ({
    tap: async () => calls.push(['tap', name]),
    input: async (value) => calls.push(['input', name, value]),
  });
  const nested = (entries) => ({
    $$: async (selector) => entries[selector] || [],
  });
  const verificationInput = nativeElement('verification-input');
  const sendButton = nativeElement('send-code-button');
  const agreementLogo = nativeElement('agreement-logo');
  const agreementConfirm = nativeElement('agreement-confirm');
  const signButton = nativeElement('sign-button');
  const agreementButtonComponent = nested({ button: [agreementConfirm] });
  const form = nested({
    '[placeholder="请输入6位验证码"]': [verificationInput],
    '.van-field__button .van-button--small': [sendButton],
  });
  const agreementDialog = nested({ 'van-button': [agreementButtonComponent] });
  const page = nested({
    '.add-card-container': [form],
    '.agreement-readlogo': [agreementLogo],
    '.confirm-button': [signButton],
    'van-dialog': [agreementDialog],
  });
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({ currentPage: async () => page, close: async () => {} }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9464,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 5,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.commitBySelectorPath(
    ['.add-card-container', '.van-field__button .van-button--small'],
    { commitId: 'send-verification-code' },
  );
  await adapter.fillBySelectorPath(
    ['.add-card-container', '[placeholder="请输入6位验证码"]'],
    '111111',
    { dataKey: 'verificationCode' },
  );
  await adapter.tapBySelectorPath(['.agreement-readlogo']);
  await adapter.tapBySelectorPath(['van-dialog', 'van-button', 'button']);
  await adapter.commitBySelectorPath(
    ['.confirm-button'],
    { commitId: 'confirm-sign' },
  );
  await adapter.stop();

  assert.deepEqual(calls, [
    ['tap', 'send-code-button'],
    ['input', 'verification-input', '111111'],
    ['tap', 'agreement-logo'],
    ['tap', 'agreement-confirm'],
    ['tap', 'sign-button'],
  ]);
});

test('选择器路径零匹配或多匹配在动作前失败且嵌套提交保留发出边界', async () => {
  let taps = 0;
  const failingButton = {
    tap: async () => {
      taps += 1;
      throw new Error('tap failed');
    },
  };
  const presentContainer = {
    $$: async () => [],
  };
  const page = {
    $$: async (selector) => {
      if (selector === '.duplicate') return [{ tap: async () => { taps += 1; } }, { tap: async () => { taps += 1; } }];
      if (selector === '.failing') return [failingButton];
      if (selector === '.present') return [presentContainer];
      return [];
    },
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({ currentPage: async () => page, close: async () => {} }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9465,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.tapBySelectorPath(['.duplicate']),
    (error) => error.code === 'SELECTOR_PATH_ELEMENT_AMBIGUOUS',
  );
  await assert.rejects(
    adapter.commitBySelectorPath(['.present', '.missing'], { commitId: 'not-dispatched' }),
    (error) => {
      assert.equal(error.code, 'SELECTOR_PATH_ELEMENT_NOT_FOUND');
      assert.equal(error.commitDispatched, false);
      assert.match(error.message, /第 2 层/);
      return true;
    },
  );
  await assert.rejects(
    adapter.commitBySelectorPath(['.failing'], { commitId: 'outcome-unknown' }),
    (error) => {
      assert.equal(error.commitDispatched, true);
      return true;
    },
  );
  await adapter.stop();

  assert.equal(taps, 1);
});

test('选择器路径使用编译后可查询节点，不把 slot 和 custom-class 源码属性当作运行时属性', async () => {
  const calls = [];
  const nativeSendButton = { tap: async () => calls.push('send') };
  const nativeSignButton = { tap: async () => calls.push('sign') };
  const container = {
    $$: async (selector) => {
      if (selector === '.van-field__button .van-button--small') return [nativeSendButton];
      return [];
    },
  };
  const page = {
    $$: async (selector) => {
      if (selector === '.add-card-container') return [container];
      if (selector === '.confirm-button') return [nativeSignButton];
      return [];
    },
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({ currentPage: async () => page, close: async () => {} }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9466,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.commitBySelectorPath(
    ['.add-card-container', '.van-field__button .van-button--small'],
    { commitId: 'send-verification-code' },
  );
  await adapter.commitBySelectorPath(
    ['.confirm-button'],
    { commitId: 'confirm-sign' },
  );
  await adapter.stop();

  assert.deepEqual(calls, ['send', 'sign']);
});

test('中文截图名称生成稳定且互不冲突的安全文件名', async () => {
  const reportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-'));
  const written = [];
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        screenshot: async ({ path: screenshotPath }) => {
          written.push(screenshotPath);
          fs.writeFileSync(screenshotPath, 'png');
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir,
    portResolver: async () => 9450,
    timeoutMs: 1000,
  });

  await adapter.start();
  const first = await adapter.screenshot('首页产品区域');
  const second = await adapter.screenshot('首页公开产品展示');
  await adapter.stop();

  assert.notEqual(first, second);
  assert.match(first, /^screenshots\/screenshot-[a-f0-9]{10}\.png$/);
  assert.match(second, /^screenshots\/screenshot-[a-f0-9]{10}\.png$/);
  assert.equal(written.length, 2);
  assert.ok(fs.existsSync(path.join(reportDir, first)));
  assert.ok(fs.existsSync(path.join(reportDir, second)));
});

test('截图目标已经存在时拒绝覆盖且不再次调用开发者工具', async () => {
  const reportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-'));
  let screenshotCalls = 0;
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        screenshot: async ({ path: screenshotPath }) => {
          screenshotCalls += 1;
          fs.writeFileSync(screenshotPath, 'original');
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir,
    portResolver: async () => 9451,
    timeoutMs: 1000,
  });

  await adapter.start();
  const screenshotPath = await adapter.screenshot('same-shot');
  await assert.rejects(
    adapter.screenshot('same-shot'),
    (error) => error.code === 'SCREENSHOT_ALREADY_EXISTS',
  );
  await adapter.stop();

  assert.equal(screenshotCalls, 1);
  assert.equal(fs.readFileSync(path.join(reportDir, screenshotPath), 'utf8'), 'original');
});

test('开发者工具 Adapter 拒绝非枚举 CLI 来源，避免路径或任意文本进入报告', () => {
  assert.throws(() => createDevtoolsAdapter({
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    cliSource: '/secret/custom/path',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
  }), /cliSource 只能是/);
});

test('开发者工具 Adapter 只接受有界整数页面稳定等待', () => {
  for (const routeSettleMs of [-1, 10001, 1.5, '2000']) {
    assert.throws(
      () => createDevtoolsAdapter({
        projectPath: '/example/miniprogram',
        cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
        reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
        routeSettleMs,
      }),
      (error) => {
        assert.equal(error.code, 'ADAPTER_OPTION_INVALID');
        assert.equal(error.category, 'infrastructure');
        return true;
      },
    );
  }
});

test('文本和可见性断言失败具有明确错误码且不触发业务操作', async () => {
  let pageReads = 0;
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          pageReads += 1;
          return { $: async () => null, $$: async () => [] };
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9429,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(adapter.expectVisible('.missing'), (error) => {
    assert.equal(error.code, 'ASSERTION_ELEMENT_NOT_VISIBLE');
    assert.equal(error.category, 'assertion');
    assert.match(error.message, /未找到预期可见元素/);
    return true;
  });
  await assert.rejects(adapter.expectText('缺失文案'), (error) => {
    assert.equal(error.code, 'ASSERTION_TEXT_NOT_FOUND');
    assert.equal(error.category, 'assertion');
    assert.match(error.message, /未找到预期文本/);
    return true;
  });
  await adapter.stop();
  assert.ok(pageReads >= 1);
});

test('可见性断言把裸自定义组件标签作为选择器且保留普通英文文本查询', async () => {
  const queried = [];
  const dialog = {};
  const loginText = { text: async () => 'Login' };
  const page = {
    $: async () => null,
    $$: async (selector) => {
      queried.push(selector);
      if (selector === 'van-dialog') return [dialog];
      if (selector === 'view') return [loginText];
      return [];
    },
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({ currentPage: async () => page, close: async () => {} }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9467,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 3,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.expectVisible('van-dialog');
  await adapter.expectText('Login');
  await adapter.stop();

  assert.ok(queried.includes('van-dialog'));
  assert.ok(queried.includes('view'));
});

test('找不到目标元素时只做有界读取且不重试点击', async () => {
  let pageReads = 0;
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          pageReads += 1;
          return { $: async () => null, $$: async () => [] };
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9428,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(adapter.tap('不存在'), /未找到可操作元素/);
  await adapter.stop();
  assert.ok(pageReads >= 1);
});

test('文本断言执行有界轮询并在异步内容出现后通过', async () => {
  let pageReads = 0;
  const expected = { text: async () => '异步成功' };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          pageReads += 1;
          return {
            $: async () => null,
            $$: async (selector) => (pageReads >= 2 && selector === 'view' ? [expected] : []),
          };
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9430,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 1000,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.expectText('异步成功');
  await adapter.stop();
  assert.ok(pageReads >= 2);
});

test('文本定位出现多个精确匹配时失败关闭而不是点击第一个', async () => {
  let taps = 0;
  const duplicated = () => ({
    text: async () => '确认',
    tap: async () => { taps += 1; },
  });
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => ({
          $: async () => null,
          $$: async (selector) => (['button', '.items'].includes(selector) ? [duplicated(), duplicated()] : []),
        }),
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9431,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.expectText('确认');
  await adapter.expectVisible('.items');
  await assert.rejects(adapter.tap('确认'), /匹配到多个元素/);
  await adapter.stop();
  assert.equal(taps, 0);
});

test('提交动作只接受稳定选择器且点击异常标记为已发出未知结果', async () => {
  let taps = 0;
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => ({
          $: async () => null,
          $$: async (selector) => (selector === '.commit-button' ? [{
            tap: async () => {
              taps += 1;
              throw new Error('连接中断');
            },
          }] : []),
        }),
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9432,
    timeoutMs: 1000,
    routeSettleMs: 0,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.commit('确认', { commitId: 'bad-target' }),
    (error) => error.code === 'COMMIT_SELECTOR_REQUIRED' && error.commitDispatched === false,
  );
  await assert.rejects(
    adapter.commit('.commit-button', { commitId: 'bind-bank-card' }),
    (error) => error.commitDispatched === true,
  );
  await adapter.stop();
  assert.equal(taps, 1);
});

test('最佳努力捕获应用错误与 Toast 并在停止时恢复监听', async () => {
  const listeners = new Map();
  const applicationCalls = [];
  const originalToast = (options) => {
    applicationCalls.push(['toast', options]);
    return 'toast-result';
  };
  const originalModal = (options) => {
    applicationCalls.push(['modal', options]);
    return 'modal-result';
  };
  globalThis.wx = { showToast: originalToast, showModal: originalModal };
  const miniProgram = {
    on: (event, listener) => listeners.set(event, listener),
    off: (event) => listeners.delete(event),
    exposeFunction: async (name, binding) => {
      globalThis[name] = binding;
    },
    evaluate: async (fn, ...args) => fn(...args),
    close: async () => {},
  };
  const adapter = createDevtoolsAdapter({
    automator: { launch: async () => miniProgram },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9433,
    timeoutMs: 1000,
  });

  await adapter.start();
  listeners.get('console')({ type: 'error', args: [{ value: '请求失败' }] });
  listeners.get('exception')({ description: '应用异常' });
  assert.equal(globalThis.wx.showToast({ title: '添加成功' }), 'toast-result');
  assert.equal(globalThis.wx.showModal({ title: '提示', content: '业务拒绝' }), 'modal-result');
  const toastEvidence = await adapter.expectDiagnostic('toast', '添加成功');
  const modalEvidence = await adapter.expectDiagnostic('modal', '业务拒绝');
  assert.equal(toastEvidence.kind, 'toast');
  assert.equal(modalEvidence.kind, 'modal');
  const beforeStop = adapter.getDiagnostics();
  assert.equal(beforeStop.capture.console, true);
  assert.equal(beforeStop.capture.exception, true);
  assert.equal(beforeStop.capture.toastModal, true);
  assert.deepEqual(beforeStop.events.map((item) => item.kind), ['console', 'exception', 'toast', 'modal']);
  assert.deepEqual(applicationCalls.map(([kind]) => kind), ['toast', 'modal']);
  await adapter.stop();
  assert.equal(globalThis.wx.showToast, originalToast);
  assert.equal(globalThis.wx.showModal, originalModal);
  assert.equal(listeners.size, 0);
  delete globalThis.__miniprogramTestingDiagnostic;
  delete globalThis.wx;
});

test('诊断断言只做有界等待，事件缺失时明确失败', async () => {
  const miniProgram = {
    on() {},
    off() {},
    exposeFunction: async (name, binding) => {
      globalThis[name] = binding;
    },
    evaluate: async (fn, ...args) => fn(...args),
    close: async () => {},
  };
  globalThis.wx = { showToast() {}, showModal() {} };
  const adapter = createDevtoolsAdapter({
    automator: { launch: async () => miniProgram },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9434,
    timeoutMs: 1000,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.expectDiagnostic('toast', '未出现'),
    (error) => (
      error.code === 'DIAGNOSTIC_EXPECTATION_NOT_MET'
      && error.category === 'assertion'
    ),
  );
  await adapter.stop();
  delete globalThis.__miniprogramTestingDiagnostic;
  delete globalThis.wx;
});

test('运行时不支持监听时诊断断言失败关闭', async () => {
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9435,
    timeoutMs: 1000,
    assertionTimeoutMs: 2,
    assertionPollMs: 1,
  });

  await adapter.start();
  await assert.rejects(
    adapter.expectDiagnostic('toast', '任意提示'),
    (error) => (
      error.code === 'DIAGNOSTIC_CAPTURE_UNAVAILABLE'
      && error.category === 'infrastructure'
    ),
  );
  await adapter.stop();
});

test('五类公开点击动作成功返回前统一等待页面切换稳定且各自只点击一次', async (t) => {
  const scenarios = [
    ['tap', (adapter) => adapter.tap('.target')],
    ['tapByRuntimeData', (adapter) => adapter.tapByRuntimeData(
      ['.target'],
      '目标项',
      { dataKey: 'choice', match: 'exact' },
    )],
    ['tapBySelectorPath', (adapter) => adapter.tapBySelectorPath(['.target'])],
    ['commit', (adapter) => adapter.commit('.target', { commitId: 'commit-target' })],
    ['commitBySelectorPath', (adapter) => adapter.commitBySelectorPath(
      ['.target'],
      { commitId: 'commit-path-target' },
    )],
  ];

  for (const [name, invoke] of scenarios) {
    await t.test(name, async () => {
      let tapCount = 0;
      let transitionActive = false;
      const element = {
        text: async () => '目标项',
        tap: async () => {
          tapCount += 1;
          transitionActive = true;
          setTimeout(() => {
            transitionActive = false;
          }, 10);
        },
      };
      const page = {
        $: async () => null,
        $$: async (selector) => (selector === '.target' ? [element] : []),
      };
      const adapter = createDevtoolsAdapter({
        automator: {
          launch: async () => ({
            currentPage: async () => page,
            close: async () => {},
          }),
        },
        projectPath: '/example/miniprogram',
        cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
        reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
        portResolver: async () => 9470,
        timeoutMs: 100,
        readAttemptTimeoutMs: 20,
        routeSettleMs: 25,
        assertionTimeoutMs: 80,
        assertionPollMs: 1,
      });

      await adapter.start();
      await invoke(adapter);
      assert.equal(tapCount, 1);
      assert.equal(transitionActive, false);
      await adapter.stop();
    });
  }
});

test('点击后的稳定等待阻止过渡页读取污染后续稳定页断言', async () => {
  let tapCount = 0;
  let transitionActive = false;
  let connectionPoisoned = false;
  const expected = { text: async () => '办理签约' };
  const backElement = {
    tap: async () => {
      tapCount += 1;
      transitionActive = true;
      setTimeout(() => {
        transitionActive = false;
      }, 10);
    },
  };
  const bankPage = {
    $$: async (selector) => (selector === '.back' ? [backElement] : []),
  };
  const transitionPage = {
    $$: async () => {
      connectionPoisoned = true;
      return new Promise(() => {});
    },
  };
  const stablePage = {
    $$: async (selector) => {
      if (connectionPoisoned) return new Promise(() => {});
      return selector === 'view' ? [expected] : [];
    },
  };
  const adapter = createDevtoolsAdapter({
    automator: {
      launch: async () => ({
        currentPage: async () => {
          if (tapCount === 0) return bankPage;
          return transitionActive ? transitionPage : stablePage;
        },
        close: async () => {},
      }),
    },
    projectPath: '/example/miniprogram',
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    reportDir: fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-devtools-adapter-')),
    portResolver: async () => 9471,
    timeoutMs: 100,
    readAttemptTimeoutMs: 5,
    routeSettleMs: 25,
    assertionTimeoutMs: 40,
    assertionPollMs: 1,
  });

  await adapter.start();
  await adapter.tapBySelectorPath(['.back']);
  await adapter.expectText('办理签约');
  await adapter.stop();

  assert.equal(tapCount, 1);
  assert.equal(connectionPoisoned, false);
});
