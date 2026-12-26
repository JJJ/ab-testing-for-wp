<?php
/**
 * Load only this plugin's classes, including in the standalone release ZIP.
 *
 * @package ABTestingForWP
 */

namespace ABTestingForWP;

defined( 'ABSPATH' ) || exit;

/**
 * Load a known plugin class on demand.
 *
 * @param string $class_name Fully qualified class name.
 */
function autoload_plugin_class( $class_name ) {
	static $files = array(
		ABTestContentParser::class      => 'helpers/ab-test-content-parser.php',
		ABTestManager::class            => 'data/ab-test-manager.php',
		ABTestStats::class              => 'data/ab-test-stats.php',
		ABTestTracking::class           => 'data/ab-test-tracking.php',
		BlockRenderer::class            => 'helpers/block-renderer.php',
		BootStrapIntegrations::class    => 'integrations/bootstrap.php',
		ContactForm7::class             => 'integrations/contact-form-7/ContactForm7.php',
		CookieManager::class            => 'helpers/cookie-manager.php',
		DoNotTrack::class               => 'helpers/do-not-track.php',
		Formidable::class               => 'integrations/formidable/Formidable.php',
		GoalActions::class              => 'actions/goals.php',
		GravityForms::class             => 'integrations/gravityforms/GravityForms.php',
		HTMLForms::class                => 'integrations/html-forms/HTMLForms.php',
		Installer::class                => 'data/installer.php',
		Integration::class              => 'integrations/Integration.php',
		MC4WP::class                    => 'integrations/mc4wp/MC4WP.php',
		NinjaForms::class               => 'integrations/ninja-forms/NinjaForms.php',
		OptionsActions::class           => 'actions/options.php',
		OptionsManager::class           => 'data/options-manager.php',
		PostsActions::class             => 'actions/posts.php',
		RegisterAdminPage::class        => 'registrations/register-admin-page.php',
		RegisterCustomPostType::class   => 'registrations/register-custom-post-type.php',
		RegisterFrontendAdminBar::class => 'registrations/register-frontend-admin-bar.php',
		RegisterGutenbergBlocks::class  => 'registrations/register-gutenberg-blocks.php',
		RegisterREST::class             => 'registrations/register-rest.php',
		RegisterRenderScripts::class    => 'registrations/register-render-scripts.php',
		RegisterShortcode::class        => 'registrations/register-shortcode.php',
		TestsActions::class             => 'actions/tests.php',
		WPForms::class                  => 'integrations/wpforms/WPForms.php',
	);

	if ( isset( $files[ $class_name ] ) ) {
		require_once __DIR__ . '/' . $files[ $class_name ];
	}
}

spl_autoload_register( __NAMESPACE__ . '\\autoload_plugin_class' );
