function checkMalformedTestId(): void {
  cy.visitAdmin('post-new.php?skipOnboarding=1');

  const attributes = {
    id: 'Test "B"',
    control: 'variantA',
    variants: [{ id: 'variantA', name: 'A' }],
  };
  const content = [
    '<p>Before test</p>',
    `<!-- wp:ab-testing-for-wp/ab-test-block ${JSON.stringify(attributes)} -->`,
    '<div class="variantA">Variant A</div>',
    '<!-- /wp:ab-testing-for-wp/ab-test-block -->',
    '<p>After test</p>',
  ].join('\n');

  cy.window().its('wp').invoke('apiFetch', {
    path: '/wp/v2/posts',
    method: 'POST',
    data: { status: 'draft', content },
  }).its('content.rendered')
    .should('include', 'Before test')
    .and('not.include', 'ABTestWrapper')
    .and('not.include', 'Variant A')
    .and('include', 'After test');
}

describe('A/B Testing', () => {
  before(() => {
    cy.cleanInstall();
  });

  beforeEach(() => {
    cy.login();
    cy.disableTooltips();
  });

  afterEach(() => {
    cy.logout();
  });

  it('Can add a test in Gutenberg', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // test if succeeded
    cy.contains('Button for Test Variant "A"')
      .should('be.visible');

    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > button')
      .eq(1)
      .click();

    cy.contains('Button for Test Variant "B"')
      .should('be.visible');
  });

  it('Can add switch between variants', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // test if succeeded
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > button')
      .eq(1)
      .click();
    cy.contains('Button for Test Variant "B"')
      .should('be.visible');
  });

  it('Can save test and displays control on frontend', () => {
    // create new post
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // save post
    cy.savePost();

    // go to post
    cy.contains('.post-publish-panel__postpublish-buttons a', 'View Post')
      .click();

    // check if it renders button
    cy.get('.ABTestWrapper').should('have.attr', 'data-test').and('match', /^[A-Za-z0-9_-]+$/);
    cy.get('.wp-block-button__link')
      .contains('Button for Test Variant “A”');
  });

  it('Omits a saved test with a malformed ID without hiding adjacent content', checkMalformedTestId);

  it('Can save test and displays variant "B" as control on frontend', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change variant to B
    cy.get('.VariantSettings select').first()
      .scrollIntoView()
      .select('B');

    // save post
    cy.savePost();

    // go to post
    cy.contains('.post-publish-panel__postpublish-buttons a', 'View Post')
      .click();

    // check if it renders button
    cy.get('.wp-block-button__link')
      .contains('Button for Test Variant “B”');
  });

  it('Can change distribution of variants', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change range input
    cy.changeRange('.VariantSettings input[type=range]', 75);

    // check if values updated correctly
    cy.get('.VariantSettings input[type=number]').eq(0)
      .should('have.value', '75');
    cy.get('.VariantSettings input[type=number]').eq(1)
      .should('have.value', '25');

    // save post
    cy.savePost();

    // reload and skip onboarding
    cy.location()
      .then(({ pathname, search }) => {
        cy.visit(`${pathname}${search}&skipOnboarding=1`);
      });

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // check if values saved correctly
    cy.get('.VariantSettings input[type=number]').eq(0)
      .should('have.value', '75');
    cy.get('.VariantSettings input[type=number]').eq(1)
      .should('have.value', '25');
  });

  it('Can change set a goal for the test', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change goal type
    cy.contains('.components-panel__body', 'Testing Goal').find('select').first()
      .scrollIntoView()
      .select('Pages', { force: true });

    // change goal page
    cy.contains('.components-panel__body', 'Testing Goal').find('select').last()
      .scrollIntoView()
      .select('Sample Page');

    // save post
    cy.savePost();

    // reload and skip onboarding
    cy.location()
      .then(({ pathname, search }) => {
        cy.visit(`${pathname}${search}&skipOnboarding=1`);
      });

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // check saved values
    cy.contains('.components-panel__body', 'Testing Goal').find('select option:selected').first()
      .should('have.text', 'Pages');
    cy.contains('.components-panel__body', 'Testing Goal').find('select option:selected').last()
      .should('have.text', 'Sample Page');
  });

  it('Can start a test for tracking', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .click({ force: true });

    // gets declare winner tab
    cy.contains('Results so far');

    // save post
    cy.savePost();

    // reload and skip onboarding
    cy.location()
      .then(({ pathname, search }) => {
        cy.visit(`${pathname}${search}&skipOnboarding=1`);
      });

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // gets declare winner tab
    cy.contains('Results so far');
  });

  it('Can convert an inline block to an A/B test', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add button block to editor
    cy.addBlockInEditor('Button');

    // change button text
    cy.get('.wp-block-button__link')
      .click()
      .type('Testing button');

    // Convert the Buttons group, including its nested button.
    cy.contains('.block-editor-block-breadcrumb__button', 'Buttons').click();
    cy.get('.block-editor-block-settings-menu button[aria-label="Options"]')
      .click();

    // convert to test
    cy.contains('Convert to A/B test')
      .click();

    // check if block is now a test
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(1)').should('contain', 'A');
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(2)').should('contain', 'B');
  });

  it('Can declare a winner', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .click({ force: true });

    // switch to variant B
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(2)')
      .click();

    cy.get('.ABTestVariant .wp-block-paragraph.rich-text')
      .eq(1)
      .click()
      .type('Variant B text');

    // save post
    cy.savePost();

    // reload and skip onboarding
    cy.location()
      .then(({ pathname, search }) => {
        cy.visit(`${pathname}${search}&skipOnboarding=1`);
      });

    // open the options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // click on declare a winner
    cy.contains('Declare a winner')
      .click({ force: true });

    // Pick variant B
    cy.contains('B — 0%')
      .click();

    // Declare the winner
    cy.contains('Declare winner')
      .click();

    // Confirm the winner
    cy.contains('Yes, "B" is the winner')
      .click();

    // Converted to variant "B"
    cy.contains('Variant B text');
  });

  it('Can change conditions of variants', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // open condition form B
    cy.contains('.VariantSettings button', 'Add condition for B')
      .scrollIntoView()
      .click();

    // change utm_source
    cy.get('.Conditionals__New select')
      .select('utm_source in URL');

    // input test value
    cy.get('.Conditionals__New .components-text-control__input')
      .clear()
      .type('test-value');

    // renders example
    cy.contains('utm_source=test-value');

    // clear and try to save
    cy.get('.Conditionals__New .components-text-control__input')
      .clear();
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();
    cy.contains('Fill in value');

    // change to query param
    cy.get('.Conditionals__New select')
      .select('Query parameter in URL');

    // clear key value
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(0)
      .clear();

    // should revert preview to defaults
    cy.contains('key=value');

    // should error on no key
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();
    cy.contains('Fill in key');

    // add test params
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(0)
      .type('e2e-test');
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(1)
      .type('test-value');

    // save condition
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();

    // add another condition to B
    cy.contains('.VariantSettings button', 'Add condition for B')
      .scrollIntoView()
      .click();

    cy.get('.Conditionals__New .components-text-control__input')
      .eq(0)
      .clear()
      .type('e2e-test-2');
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(1)
      .clear()
      .type('test-value');

    // save condition
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();

    // open conditions form for A
    cy.contains('.VariantSettings button', 'Add condition for A')
      .click();

    cy.get('.Conditionals__New .components-text-control__input')
      .eq(0)
      .clear()
      .type('e2e-test-3');
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(1)
      .clear()
      .type('another-value');

    // save condition
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();

    // shows list of conditions
    cy.contains('Force variant B when either');
    cy.contains('e2e-test=test-value');

    // change distribution of A to 100
    cy.changeRange('.VariantSettings input[type=range]', 100);

    // save post
    cy.savePost();

    // reload and skip onboarding
    cy.location()
      .then(({ pathname, search }) => {
        cy.visit(`${pathname}${search}&skipOnboarding=1`);
      });

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // conditions were saved
    cy.contains('Force variant B when either');
    cy.contains('e2e-test=test-value');

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .click({ force: true });

    // update post
    cy.get('.editor-post-publish-button')
      .click();

    // go to post with condition
    cy.contains('View Post')
      .then((element: any) => {
        // go to URL
        cy.visit(`${element[0].href}&e2e-test=test-value`);

        // Should put you in variant B
        cy.contains('Button for Test Variant “B”');

        // go to URL
        cy.visit(`${element[0].href}&e2e-test-3=another-value`);

        // Should put you in variant A
        cy.contains('Button for Test Variant “A”');

        // go to URL
        cy.visit(`${element[0].href}&e2e-test-2=test-value`);

        // Should put you in variant B again
        cy.contains('Button for Test Variant “B”');
      });
  });

  it('Will not clash conditions when visitor is already in variant', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // open condition form
    cy.contains('.VariantSettings button', 'Add condition for B')
      .scrollIntoView()
      .click();

    // change utm_source
    cy.get('.Conditionals__New select')
      .select('utm_source in URL');

    // input test value
    cy.get('.Conditionals__New .components-text-control__input')
      .clear()
      .type('test-value');

    // save condition
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();

    // open conditions form for A
    cy.contains('.VariantSettings button', 'Add condition for A')
      .click();

    cy.get('.Conditionals__New .components-text-control__input')
      .eq(0)
      .clear()
      .type('e2e-test');
    cy.get('.Conditionals__New .components-text-control__input')
      .eq(1)
      .clear()
      .type('test-value');

    // save condition
    cy.get('.Conditionals__Buttons > .is-primary')
      .click();

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .click({ force: true });

    // save post
    cy.savePost();

    // go to post with condition
    cy.contains('View Post')
      .then((element: any) => {
        // go to URL
        cy.visit(`${element[0].href}&utm_source=test-value`);

        // Should put you in variant B
        cy.contains('Button for Test Variant “B”');

        cy.visit(element[0].href);

        // Should still put you in variant B
        cy.contains('Button for Test Variant “B”');

        // go to URL
        cy.visit(`${element[0].href}&e2e-test=test-value`);

        // Should put you in variant A
        cy.contains('Button for Test Variant “A”');

        cy.visit(element[0].href);

        // Still in A when reloading because of cookie
        cy.contains('Button for Test Variant “A”');
      });
  });
});
