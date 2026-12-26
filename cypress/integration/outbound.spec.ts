describe('Outbound link tracking', () => {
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

  const SITE = 'http://localhost:9000/?p=2';

  it('Can setup test for outbound tracking', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change goal type
    cy.contains('.components-panel__body', 'Testing Goal').find('select').first()
      .scrollIntoView()
      .select('Outbound link', { force: true });

    // Enter an URL
    cy.contains('.components-panel__body', 'Testing Goal').find('input[type=text]')
      .type('https://abtestingforwp.com');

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
    cy.contains('.components-panel__body', 'Testing Goal').find('select').first()
      .scrollIntoView()
      .should('contain', 'Outbound link');
    cy.contains('.components-panel__body', 'Testing Goal').find('input[type=text]')
      .invoke('val')
      .should('contain', 'https://abtestingforwp.com');
  });

  it('Will track visits to outbound links', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change goal type
    cy.contains('.components-panel__body', 'Testing Goal').find('select').first()
      .scrollIntoView()
      .select('Outbound link', { force: true });

    // Enter an URL
    cy.contains('.components-panel__body', 'Testing Goal').find('input[type=text]')
      .type(SITE);

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .scrollIntoView()
      .click({ force: true });

    // edit button A
    cy.get('.wp-block-button .wp-block-button__link')
      .eq(0)
      .click()
      .type('{ctrl}k');
    cy.get('.block-editor-link-control__search-input input')
      .type(`${SITE}{enter}`);

    // switch to tab B
    cy.get('.ab-test-for-wp__VariantSelector > .components-button-group > :nth-child(2)')
      .click();

    // edit button B
    cy.get('.wp-block-button .wp-block-button__link')
      .eq(1)
      .click()
      .type('{ctrl}k');
    cy.get('.block-editor-link-control__search-input input')
      .type(`${SITE}{enter}`);

    // save post
    cy.savePost();

    // go to post
    cy.contains('View Post')
      .click();

    // click outbound link
    cy.get('.ABTestWrapper .wp-block-button__link')
      .click({ force: true });

    // check results
    cy.visitAdmin();

    // go to overview
    cy.contains('A/B Testing')
      .click();

    // should contain a winner variant
    cy.get('.ABTestWinning > :nth-child(3)')
      .last()
      .should('contain', '1');

    // shows outbound link conversion
    cy.contains(SITE);
  });

  it('Will track form submits to outbound links', () => {
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // change goal type
    cy.contains('.components-panel__body', 'Testing Goal').find('select').first()
      .scrollIntoView()
      .select('Outbound link', { force: true });

    // Enter an URL
    cy.contains('.components-panel__body', 'Testing Goal').find('input[type=text]')
      .type(SITE);

    // start test
    cy.get('.ABTest__General input[type=checkbox]')
      .scrollIntoView()
      .click({ force: true });

    // add HTML block
    cy.addBlockInEditor('HTML');

    // enter HTML
    cy.get('.block-editor-plain-text')
      .type(`<form action="${SITE}" method="get"><button type="submit">GO!</button></form>`);

    // save post
    cy.savePost();

    // go to post
    cy.contains('View Post')
      .click();

    // submit form
    cy.get('form > button')
      .click();

    // check results
    cy.visitAdmin();

    // go to overview
    cy.contains('A/B Testing')
      .click();

    // should contain a winner variant
    cy.get('.ABTestWinning > :nth-child(3)')
      .last()
      .should('contain', '1');
  });
});
