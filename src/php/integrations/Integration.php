<?php

namespace ABTestingForWP;

defined( 'ABSPATH' ) || exit;

if(!function_exists('is_plugin_active')) {
    require_once ABSPATH . 'wp-admin/includes/plugin.php';
}

class Integration {

    protected $wpdb;
    private $query = '';
    private $transform = false;

    public function __construct() {
        if (!$this->isPluginActive()) return;
        $this->loadIntegration();

        global $wpdb;
        $this->wpdb = $wpdb;
    }

    protected function loadIntegration() {
    }

    protected function getPluginSlug() {
        return $this->pluginSlug;
    }

    private function isPluginActive() {
        return is_plugin_active($this->getPluginSlug()) && $this->extraPluginCheck();
    }

    protected function addCustomQuery($type = '', $query = '', $transform = false) {
        if ($query === '') return;

        add_filter(
            "ab-testing-for-wp_custom-query-{$type}",
            function () use ($query, $transform) {
                $this->performCustomQuery($query, $transform);
            },
            10,
            0
        );
    }

    public function performCustomQuery($query, $transform) {
        $wpdb = $this->wpdb;

        // Retain the three form integrations' query templates and sort orders.
        switch ( $query ) {
            case 'SELECT id, title FROM %snf3_forms ORDER BY updated_at DESC':
                $results = $wpdb->get_results( $wpdb->prepare(
                    'SELECT id, title FROM %i ORDER BY updated_at DESC',
                    $wpdb->prefix . 'nf3_forms'
                ) );
                break;
            case 'SELECT id, name FROM %sfrm_forms ORDER BY created_at DESC':
                $results = $wpdb->get_results( $wpdb->prepare(
                    'SELECT id, name FROM %i ORDER BY created_at DESC',
                    $wpdb->prefix . 'frm_forms'
                ) );
                break;
            case 'SELECT id, title FROM %sgf_form ORDER BY date_updated, date_created DESC':
                $results = $wpdb->get_results( $wpdb->prepare(
                    'SELECT id, title FROM %i ORDER BY date_updated, date_created DESC',
                    $wpdb->prefix . 'gf_form'
                ) );
                break;
            default:
                return array();
        }

        if (!$transform) return $results;

        return array_map($transform, $results);
    }

    /**
     * You can overwrite this method for an extra check in the isPluginActive
     */
    protected function extraPluginCheck() {
        return true;
    }

}
