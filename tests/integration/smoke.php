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

// Exercise the installed schema and the prepared table identifiers on each core version.
$ab_testing_post = wp_insert_post(
	array(
		'post_title'  => 'A/B integration fixture',
		'post_status' => 'publish',
	),
	true
);
if ( is_wp_error( $ab_testing_post ) ) {
	throw new RuntimeException( 'Could not create the integration fixture.' );
}

$ab_testing_manager = new ABTestingForWP\ABTestManager();
$ab_testing_id      = wp_generate_password( 12, false );
$ab_testing_variant = array(
	'id'   => wp_generate_password( 12, false ),
	'name' => "Editor's choice",
);
$ab_testing_goal    = (string) $ab_testing_post;

try {
	$ab_testing_manager->insertTest(
		$ab_testing_post,
		array(
			'id'           => $ab_testing_id,
			'title'        => 'A/B fixture',
			'isEnabled'    => true,
			'control'      => $ab_testing_variant['id'],
			'postGoal'     => $ab_testing_goal,
			'postGoalType' => 'post',
			'startedAt'    => '2020-01-01 00:00:00',
		)
	);
	$ab_testing_manager->insertVariant( $ab_testing_id, $ab_testing_variant );
	$ab_testing_condition = array(
		'key'   => 'campaign',
		'value' => '50% off',
	);
	$ab_testing_manager->insertVariantCondition( $ab_testing_variant, $ab_testing_condition );
	$ab_testing_manager->addTracking( $ab_testing_variant['id'], 'P' );
	$ab_testing_manager->addTracking( $ab_testing_variant['id'], 'C', '2020-01-01 00:00:00' );
	$ab_testing_data = $ab_testing_manager->getTestsByIds( array( $ab_testing_id, 'unused' ) );
	if ( 1 !== count( $ab_testing_data ) || 1 !== count( $ab_testing_data[0]['variants'] ) ) {
		throw new RuntimeException( 'The test or variant did not round-trip.' );
	}
	$ab_testing_row = $ab_testing_data[0]['variants'][0];
	if ( $ab_testing_row['name'] !== $ab_testing_variant['name'] || array( $ab_testing_condition ) !== $ab_testing_row['conditions']
		|| 1 !== $ab_testing_row['participants'] || 1 !== $ab_testing_row['conversions'] ) {
		throw new RuntimeException( 'The variant, conditions or conversion counts changed.' );
	}
	if ( ! $ab_testing_manager->getEnabledVariantsByGoal( $ab_testing_goal, 'post' )
		|| $ab_testing_manager->getEnabledVariantsByGoal( $ab_testing_goal, 'page' ) ) {
		throw new RuntimeException( 'Goal type filtering failed.' );
	}
	$ab_testing_manager->archiveTestDataFromPost( $ab_testing_post );
	if ( $ab_testing_manager->getTestsByIds( array( $ab_testing_id ) ) ) {
		throw new RuntimeException( 'Archived tests remain visible.' );
	}
} finally {
	$ab_testing_manager->wipeTestDataFromPost( $ab_testing_post );
	// The isolated wp-env database is destroyed with its tracking history after this run.
	wp_delete_post( $ab_testing_post, true );
}
