Cypress.Commands.add('login', () => {
  cy.request({
    url: '/wp-login.php',
    method: 'POST',
    form: true,
    body: {
      log: Cypress.env('WP_USER'),
      pwd: Cypress.env('WP_PASSWORD'),
      rememberme: 'forever',
      testcookie: 1,
    },
  });
});

Cypress.Commands.add('logout', () => {
  // clear all cookies
  cy.getCookies()
    .then((cookies) => {
      cookies.forEach((cookie) => cy.clearCookie(cookie.name));
    });
});

Cypress.Commands.add('wipeABTestingCookies', () => {
  // clear all cookies
  cy.getCookies()
    .then((cookies) => {
      cookies
        .filter((cookie) => cookie.name.indexOf('ab-testing-for-wp') > -1)
        .forEach((cookie) => cy.clearCookie(cookie.name));
    });
});

Cypress.Commands.add('visitAdmin', (page = '') => {
  cy.visit(`/wp-admin/${page}`);
});

type BlockEditor = {
  blocks: { createBlock(name: string): unknown };
  data: {
    select(store: string): { getGlobalBlockCount(name: string): number };
    dispatch(store: string): { insertBlocks(blocks: unknown[]): void };
  };
};

Cypress.Commands.add('addBlockInEditor', (search: string, name?: string) => {
  const blocks: Record<string, string> = {
    'A/B Test': 'ab-testing-for-wp/ab-test-block-inserter',
    Button: 'core/buttons',
    HTML: 'core/html',
    Shortcode: 'core/shortcode',
  };

  // Use the public editor API for setup. The inserter's pattern preview
  // loads blob frames that Cypress 4 cannot access on WordPress 6.4.
  function insertBlock(wp: BlockEditor): void {
    const count = wp.data.select('core/block-editor')
      .getGlobalBlockCount('ab-testing-for-wp/ab-test-block');
    const block = wp.blocks.createBlock(blocks[search]);
    wp.data.dispatch('core/block-editor').insertBlocks([block]);

    if (name) {
      // The inserter asynchronously replaces itself with the new container.
      cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
        .should('have.length', count + 1)
        .last()
        .click();
    }
  }

  cy.get('.block-editor-writing-flow').should('be.visible');
  cy.window().its('wp').then(insertBlock);

  if (name) {
    // fill in name
    cy.get('.ABTest__General input[type=text]')
      .clear({ force: true })
      .type(name, { force: true })
      .wait(100);
  }
});

Cypress.Commands.add('savePost', () => {
  cy.get('.editor-post-publish-panel__toggle')
    .click();
  cy.get('.editor-post-publish-panel__header-publish-button > .components-button')
    .click();

  // wait for saving
  cy.contains('Post published.');
});

Cypress.Commands.add('focusBlock', (number = 0) => {
  cy.get('[data-type="ab-testing-for-wp/ab-test-block"]')
    .eq(number)
    .click({ force: true });
});

Cypress.Commands.add('disableTooltips', () => {
  const dataKey = 'WP_DATA_USER_1';

  cy.clearLocalStorage(dataKey)
    .then((storage) => {
      const currentData = JSON.parse(storage.getItem(dataKey) || '{}');

      if (!currentData['core/nux']) {
        currentData['core/nux'] = {};
      }

      if (!currentData['core/nux'].preferences) {
        currentData['core/nux'].preferences = {};
      }

      currentData['core/nux'].preferences = {
        areTipsEnabled: false,
      };

      storage.setItem(dataKey, JSON.stringify(currentData));
    });
});

const nativeInputValueSetter = (Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  'value',
) || { set: (): void => undefined }).set as any;

Cypress.Commands.add('changeRange', (selector: string, value: number) => {
  cy.get(selector)
    .eq(0)
    .then((element) => {
      // natively set
      nativeInputValueSetter.call(element[0], value);

      // now dispatch the event
      element[0].dispatchEvent(new Event('change', { bubbles: true }));
    });
});

Cypress.Commands.add('installWordPress', () => {
  // go to install page
  cy.visitAdmin('install.php');

  cy.get('body')
    .eq(0)
    .then((body) => {
      // select language if on language page
      if (body.hasClass('language-chooser')) {
        cy.get('#language-continue')
          .click();
      }
    });

  // fill out form
  cy.get('#weblog_title')
    .type('A/B Testing for WordPress E2E tests');

  cy.get('#user_login')
    .type(Cypress.env('WP_USER'));

  cy.get('#pass1').clear({ force: true })
    .type(Cypress.env('WP_PASSWORD'), { force: true });

  cy.get('#admin_email')
    .type('e2e@abtestingforwp.com');

  cy.get('#submit')
    .click();

  // Check if installed
  cy.contains('WordPress has been installed.');
});

Cypress.Commands.add('activatePlugin', () => {
  cy.login();

  // go to plugins page
  cy.visitAdmin('plugins.php');

  // has plugin installed
  cy.contains('A/B Testing for WordPress');

  // activate plugin
  cy.get('tr[data-plugin="ab-testing-for-wp/ab-testing-for-wp.php"] .activate a')
    .click();

  // check if worked
  cy.contains('Plugin activated.');
});

Cypress.Commands.add('wipeInstall', () => {
  cy.exec('npm run e2e:wipe-db');
});

Cypress.Commands.add('cleanInstall', () => {
  cy.exec('npm run e2e:reset-db');
  // Let core upgrade the original plugin fixture to the current test schema.
  cy.request('/wp-admin/upgrade.php?step=1');
});
