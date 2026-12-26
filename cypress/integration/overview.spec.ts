describe('Overview of created tests', () => {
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

  it('Lists inline tests created in posts / pages', () => {
    // create new post
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test', 'Inline A/B Test');

    // Change target post to "Hello World!"
    cy.contains('.components-panel__body', 'Testing Goal').find('select').last()
      .select('Hello world!');

    // save post
    cy.savePost();

    // The full-screen editor hides the admin menu.
    cy.visitAdmin();
    cy.contains('#adminmenu a', 'A/B Testing')
      .click();

    // shows test in list
    cy.contains('Inline A/B Test');

    // shows test goal
    cy.contains('Hello world!');
  });

  it('Lists stand alone tests', () => {
    cy.visitAdmin('post-new.php?post_type=abt4wp-test&skipOnboarding=1');

    // wait for test to get focus
    cy.focusBlock();

    // fill in title
    cy.get('.editor-post-title__input')
      .type('Stand alone test', { force: true });

    // save test
    cy.savePost();

    // The full-screen editor hides the admin menu.
    cy.visitAdmin();
    cy.contains('#adminmenu a', 'A/B Testing')
      .click();

    // shows test in list
    cy.contains('Stand alone test');
  });

  it('Can start and stop tests from the overview', () => {
    cy.visitAdmin('post-new.php?post_type=abt4wp-test&skipOnboarding=1');

    // wait for test to get focus
    cy.focusBlock();

    // fill in title
    cy.get('.editor-post-title__input')
      .type('Start me test', { force: true });

    // save test
    cy.savePost();

    // The full-screen editor hides the admin menu.
    cy.visitAdmin();
    cy.contains('#adminmenu a', 'A/B Testing')
      .click();

    // start the test
    cy.contains('Start me test')
      .parent()
      .parent()
      .parent()
      .contains('Run test')
      .click({ force: true });

    // indicator should turn on
    cy.contains('Start me test')
      .parent()
      .parent()
      .parent()
      .get('.indicator--on');

    // stop test
    cy.contains('Start me test')
      .parent()
      .parent()
      .parent()
      .contains('Stop test')
      .click({ force: true });

    // indicator should be off
    cy.contains('Start me test')
      .parent()
      .parent()
      .parent()
      .get('.indicator--off');
  });
});
