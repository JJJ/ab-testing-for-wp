<?php
/**
 * Verify plugin registration through the public WordPress APIs.
 *
 * @package ABTestingForWP
 */

if ( ! post_type_exists( 'abt4wp-test' ) || ! shortcode_exists( 'ab-test' ) ) {
	throw new RuntimeException( 'The A/B test post type or shortcode is missing.' );
}

if ( false === has_action( 'rest_api_init', 'ABTestingForWP\\bootstrapREST' ) ) {
	throw new RuntimeException( 'The A/B test REST registration hook is missing.' );
}

if ( '' !== do_shortcode( '[ab-test]' ) ) {
	throw new RuntimeException( 'An empty test shortcode should produce no output.' );
}
