describe('Stand alone A/B tests', () => {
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

  function createStandAloneTest(name: string): void {
    cy.visitAdmin('post-new.php?post_type=abt4wp-test&skipOnboarding=1');

    // wait for test to get focus
    cy.focusBlock();

    // fill in title
    cy.get('.editor-post-title__input')
      .type(name, { force: true });

    // save test
    cy.savePost();
  }

  function reloadWithoutTour({ pathname, search }: Location): void {
    cy.visit(`${pathname}${search}&skipOnboarding=1`);
  }

  it('Should allow the user to create a stand alone test', () => {
    createStandAloneTest('This is a stand alone test');

    // reload and skip onboarding
    cy.location().then(reloadWithoutTour);
  });

  it('Should be able to pick stand alone tests when adding A/B test in content', () => {
    const TEST_TITLE = 'Stand alone in content';

    createStandAloneTest(TEST_TITLE);

    // go to new post create page
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // should see popup
    cy.get('.components-modal__content');

    // choose to insert existing
    cy.get('.Inserter__actions > .is-secondary')
      .click();

    // select correct test
    cy.get('.Inserter__picking select')
      .select(TEST_TITLE);

    // add to content
    cy.get('.Inserter__picking > .is-primary')
      .click()
      .wait(500);

    // Click on test to activate
    cy.get('.EditWrapper__Overlay')
      .click();

    // check if editing page is loaded
    cy.contains(TEST_TITLE);
  });

  it('Can choose to add inline test when adding to content', () => {
    createStandAloneTest('Dummy test to pop up choice');

    // go to new post create page
    cy.visitAdmin('post-new.php?skipOnboarding=1');

    // add default test
    cy.addBlockInEditor('A/B Test');

    // should see popup
    cy.get('.components-modal__content');

    // choose to insert new
    cy.get('.Inserter__actions > .is-primary')
      .click();

    // should have added standard test
    cy.contains('Button for Test Variant "A"');
  });

  it('Can use shortcode of stand alone test', () => {
    createStandAloneTest('Shortcode test A/B Test');

    cy.location().then(reloadWithoutTour);
    cy.focusBlock();

    // open test options
    cy.get('.ab-test-for-wp__VariantSelector .components-button-group > :nth-child(3)')
      .click();

    // grab shortcode
    cy.get('code')
      .then((code) => {
        const codeText = code.text();

        // go to new post create page
        cy.visitAdmin('post-new.php?skipOnboarding=1');

        // add shortcode block
        cy.addBlockInEditor('Shortcode');

        // input shortcode
        cy.get('.wp-block-shortcode textarea')
          .type(codeText);
      });

    // save content
    cy.savePost();

    // go to post
    cy.contains('.post-publish-panel__postpublish-buttons a', 'View Post')
      .click();

    // should have added standard test
    cy.contains('Button for Test Variant “A”');
  });
});
