<?php

namespace ABTestingForWP;

class Installer {

    private $migrations = [
        'addGoalTypeColumn',
        'fillInGoalType',
        'addTitleColumn',
        'fillInTitle',
        'postGoalToVarchar',
        'addVariantConditions',
    ];

    public function __construct($fileRoot) {
        if ($fileRoot) {
            register_activation_hook($fileRoot, [$this, 'install']);
            add_action('init', [$this, 'runMigrations'], 1);
        }
    }

    public function install() {
        $this->createTables();
    }

    public function uninstall() {
        $this->removeTables();
    }

    public function runMigrations() {
        $optionsManager = new OptionsManager();
        $lastMigration = $optionsManager->getOption('lastMigration', '');
        $lastMigrationToBeAt = $this->migrations[sizeof($this->migrations) - 1];

        if ($lastMigration !== $lastMigrationToBeAt) {
            // find index in array to start at
            $start = array_search($lastMigration, $this->migrations);
            $start = $start === false ? 0 : $start + 1;

            $migrationsToRun = array_slice($this->migrations, $start);

            // if for some reason the migrations are empty... abort
            if (sizeof($migrationsToRun) === 0) return;

            global $wpdb;

            $wpdb->show_errors();

            $tablePrefix = $wpdb->prefix;

            foreach($migrationsToRun as $methodName) {
                $this->$methodName( $tablePrefix );
            }

            // update last run migration to last in line
            $optionsManager->setOption('lastMigration', $lastMigrationToBeAt);
        }
    }

    public function repair() {
        // cache current tracking
        $abTestManager = new ABTestManager();
        $tracking = $abTestManager->getAllTracking();

        // wipe everything
        $this->uninstall();

        // install tables
        $this->install();

        // remove migration option
        $optionsManager = new OptionsManager();
        $optionsManager->setOption('lastMigration', '');

        // run the migrations
        $this->runMigrations();

        // look for tests and repopulate the database
        $this->repopulate();

        // restore tracking
        foreach ($tracking as $track) {
            $abTestManager->addTracking($track->variantId, $track->track, $track->date);
        }
    }

    private function repopulate() {
        $postActions = new PostsActions();
        $postTypes = get_post_types();

        $the_query = new \WP_Query([
            'nopaging' => true,
            's' => 'wp:ab-testing-for-wp/ab-test-block',
            'post_type' => $postTypes
        ]);

        if ($the_query->have_posts()) {
            while ($the_query->have_posts()) {
                $the_query->the_post();

                $postActions->updateBlockData(get_the_ID());
            }
        }
    }

    private function addGoalTypeColumn($tablePrefix) {
        global $wpdb;

        $wpdb->query( $wpdb->prepare(
            'ALTER TABLE %i ADD `postGoalType` VARCHAR(20) NULL DEFAULT NULL AFTER `postGoal`',
            $tablePrefix . 'ab_testing_for_wp_ab_test'
        ) );
    }

    private function fillInGoalType($tablePrefix) {
        global $wpdb;

        $wpdb->query( $wpdb->prepare(
            'UPDATE %i AS t INNER JOIN %i AS p ON t.postGoal = p.ID
             SET t.postGoalType = p.post_type WHERE t.postGoalType IS NULL',
            $tablePrefix . 'ab_testing_for_wp_ab_test',
            $tablePrefix . 'posts'
        ) );
    }

    private function addTitleColumn($tablePrefix) {
        global $wpdb;

        $wpdb->query( $wpdb->prepare(
            'ALTER TABLE %i ADD `title` TEXT NULL AFTER `startedAt`',
            $tablePrefix . 'ab_testing_for_wp_ab_test'
        ) );
    }

    private function fillInTitle($tablePrefix) {
        global $wpdb;

        $wpdb->query( $wpdb->prepare(
            'UPDATE %i AS t INNER JOIN %i AS p ON t.postId = p.ID
             SET t.title = CONCAT(%s, p.post_title, %s) WHERE t.title IS NULL',
            $tablePrefix . 'ab_testing_for_wp_ab_test',
            $tablePrefix . 'posts',
            'Test "',
            '"'
        ) );
    }

    private function postGoalToVarchar($tablePrefix) {
        global $wpdb;

        $wpdb->query( $wpdb->prepare(
            'ALTER TABLE %i CHANGE `postGoal` `postGoal` VARCHAR(32) NULL DEFAULT NULL',
            $tablePrefix . 'ab_testing_for_wp_ab_test'
        ) );
    }

    private function addVariantConditions($tablePrefix) {
        global $wpdb;

        $charset_collate = $wpdb->get_charset_collate();
        $maxLength = $this->getMaxVarcharLength();
        $wpdb->query( $wpdb->prepare(
            "CREATE TABLE IF NOT EXISTS %i (
                `variantId` varchar(32) NOT NULL DEFAULT '',
                `key` varchar(%d) NOT NULL DEFAULT '',
                `value` varchar(%d) NOT NULL DEFAULT '',
                PRIMARY KEY (`variantId`, `key`, `value`)
            ) ENGINE = InnoDB $charset_collate;",
            $tablePrefix . 'ab_testing_for_wp_variant_condition',
            $maxLength,
            $maxLength
        ) );
    }

    private function getMaxVarcharLength() {
        global $wpdb;

        if ($wpdb->has_cap('collation')) {
            if ($wpdb->charset === 'utf8mb4') {
                return 191;
            }
        }

        return 255;
    }

    private function removeTables() {
        global $wpdb;

        $wpdb->show_errors();

        $tablePrefix = $wpdb->prefix;

        foreach ( array( 'ab_test', 'log', 'variant', 'variant_condition' ) as $suffix ) {
            $wpdb->query( $wpdb->prepare( 'DROP TABLE %i', $tablePrefix . 'ab_testing_for_wp_' . $suffix ) );
        }
    }

    private function createTables() {
        global $wpdb;

        $wpdb->show_errors();

        $charset_collate = $wpdb->get_charset_collate();

        $wpdb->query( $wpdb->prepare(
            "CREATE TABLE IF NOT EXISTS %i (
                `id` varchar(32) NOT NULL DEFAULT '',
                `postId` bigint(20) DEFAULT NULL,
                `isEnabled` tinyint(1) DEFAULT 0,
                `startedAt` datetime DEFAULT NULL,
                `control` varchar(32) DEFAULT NULL,
                `postGoal` bigint(20) DEFAULT NULL,
                `isArchived` tinyint(1) DEFAULT 0,
                PRIMARY KEY (`id`)
            ) ENGINE = InnoDB $charset_collate;",
            $wpdb->prefix . 'ab_testing_for_wp_ab_test'
        ) );

        $wpdb->query( $wpdb->prepare(
            "CREATE TABLE IF NOT EXISTS %i (
                `id` varchar(32) NOT NULL DEFAULT '',
                `testId` varchar(32) DEFAULT NULL,
                `name` varchar(%d) DEFAULT NULL,
                `participants` int(11) DEFAULT 0,
                `conversions` int(11) DEFAULT 0,
                PRIMARY KEY (`id`)
            ) ENGINE = InnoDB $charset_collate;",
            $wpdb->prefix . 'ab_testing_for_wp_variant',
            $this->getMaxVarcharLength()
        ) );

        $wpdb->query( $wpdb->prepare(
            "CREATE TABLE IF NOT EXISTS %i (
                `id` int(11) unsigned NOT NULL AUTO_INCREMENT,
                `variantId` varchar(32) NOT NULL DEFAULT '',
                `track` varchar(1) NOT NULL DEFAULT 'P',
                `date` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (`id`)
            ) ENGINE = InnoDB $charset_collate;",
            $wpdb->prefix . 'ab_testing_for_wp_log'
        ) );
    }
}
