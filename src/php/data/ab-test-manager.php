<?php

namespace ABTestingForWP;

class ABTestManager {
    private $variantConditionTable;
    private $variantTable;
    private $abTestTable;
    private $logTable;
    private $postsTable;

    public function __construct() {
        global $wpdb;
        $wpdb->show_errors();

        $table_prefix = $wpdb->prefix;

        $this->variantConditionTable = $table_prefix . 'ab_testing_for_wp_variant_condition';
        $this->variantTable = $table_prefix . 'ab_testing_for_wp_variant';
        $this->abTestTable = $table_prefix . 'ab_testing_for_wp_ab_test';
        $this->logTable = $table_prefix . 'ab_testing_for_wp_log';
        $this->postsTable = $table_prefix . 'posts';
    }

    public function getTestDataByPost($postId) {
        $content_post = get_post($postId);
        $content = $content_post->post_content;

        return ABTestContentParser::testDataFromContent($content);
    }

    public function getStatsByTest($testId) {
        global $wpdb;

        $wpdb->hide_errors();

        $results =  $wpdb->get_results($wpdb->prepare("
        SELECT id, name, participants, conversions
        FROM %i
        WHERE testId = %s;
        ", $this->variantTable, $testId));

        $wpdb->show_errors();

        return $results;
    }

    public function hasTests() {
        global $wpdb;

        $wpdb->hide_errors();

        $result = (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT 1 FROM %i LIMIT 1', $this->abTestTable ) );

        $wpdb->show_errors();

        return $result;
    }

    public function getAllTests($extraQuery = '') {
        global $wpdb;

        $wpdb->hide_errors();

        $data = $wpdb->get_results("
        SELECT t.id, t.isEnabled, t.startedAt, t.title, t.control, t.postId, t.postGoal,
        t.postGoalType, p1.post_type AS postType, p1.post_title AS postName,
        p2.post_title AS goalName, p2.post_type AS goalType, t.isArchived,
        (
            SELECT SUM(participants)
            FROM `{$this->variantTable}` AS v
            WHERE v.testId = t.id
        ) as totalParticipants
        FROM `{$this->abTestTable}` AS t
        INNER JOIN `{$this->postsTable}` AS p1 ON t.postId = p1.ID
        LEFT JOIN `{$this->postsTable}` AS p2 ON t.postGoal = p2.ID
        WHERE t.isArchived = 0 {$extraQuery}
        ORDER BY t.postId ASC
        ");

        $wpdb->show_errors();

        return array_map([$this, 'mapTest'], $data);
    }

    public function getTestById($testId) {
        global $wpdb;

        $results = $this->getAllTests($wpdb->prepare('AND t.id = %s', $testId));
        return $results[0];
    }

    public function getTestsByIds($ids) {
        global $wpdb;

        if ( empty( $ids ) ) {
            return array();
        }
        $values = array();
        foreach ( $ids as $id ) {
            $values[] = $wpdb->prepare( '%s', $id );
        }
        $extraQuery = 'AND t.id IN (' . implode( ',', $values ) . ')';

        return $this->getAllTests($extraQuery);
    }

    public function getTestPostId($testId) {
        global $wpdb;

        $wpdb->hide_errors();

        $result = $wpdb->get_var($wpdb->prepare("
        SELECT t.postId
        FROM %i AS t
        WHERE t.isArchived = 0 AND t.id = %s
        ORDER BY t.postId ASC
        ", $this->abTestTable, $testId));

        $wpdb->show_errors();

        return $result;
    }

    private function mapTest($test) {
        global $wpdb;

        $test = (array) $test;
        $test['isEnabled'] = (bool) $test['isEnabled'];
        $test['isArchived'] = (bool) $test['isArchived'];

        $test['postLink'] = get_edit_post_link($test['postId']);
        $test['postDeleteLink'] = get_delete_post_link($test['postId'], '', true);
        $test['goalLink'] = get_edit_post_link($test['postGoal']);

        $wpdb->hide_errors();

        $test['variants'] = $wpdb->get_results($wpdb->prepare("
        SELECT id, name, participants, conversions
        FROM %i
        WHERE testId = %s
        ORDER BY name ASC
        ", $this->variantTable, $test['id']));

        foreach($test['variants'] as $variant) {
            $variant = (array) $variant;

            if ($variant['id'] === $test['control']) {
                $controlVariant = $variant;
            }
        }

        foreach ( $test['variants'] as $index => $variant ) {
            $variant = (array) $variant;
            $variant['conditions'] = $wpdb->get_results(
                $wpdb->prepare(
                    'SELECT `key`, `value` FROM %i WHERE variantId = %s ORDER BY `key` ASC',
                    $this->variantConditionTable,
                    $variant['id']
                ),
                ARRAY_A
            );
            $test['variants'][ $index ] = $variant;
        }

        $wpdb->show_errors();

        $crc = $controlVariant['participants'] > 0
            ? $controlVariant['conversions'] / $controlVariant['participants']
            : 0;

        $test['variants'] = array_map(
            function ($variant) use ($crc) {
                $variant = (array) $variant;

                $variant['conversions'] = (int) $variant['conversions'];
                $variant['participants'] = (int) $variant['participants'];

                $crr = $variant['participants'] > 0
                    ? $variant['conversions'] / $variant['participants']
                    : 0;

                $variant['rate'] = $variant['participants'] > 0
                    ? round($crr * 100)
                    : 0;
                $variant['uplift'] = round($crc === 0 ? 0 : ($crr - $crc) / $crc * 1000) / 10;

                return $variant;
            },
            $test['variants']
        );

        $test['variants'] = array_map(
            function ($variant) use ($test) {
                $variant['leading'] = true;

                foreach ($test['variants'] as $check) {
                    if ($check['rate'] > $variant['rate']) {
                        $variant['leading'] = false;
                    }
                }

                return $variant;
            },
            $test['variants']
        );

        return $test;
    }

    public function mapToOutput($test) {
        $test['startedAt'] = strtotime($test['startedAt']) * 1000;

        // if no goal is set, show placeholders
        if ($test['postGoal'] === '0' || $test['postGoal'] === '') {
            $test['goalName'] = '—';
        }

        // fill in conversion goal for outbound links
        if ($test['postGoalType'] === 'outbound') {
            $test['goalName'] = $test['postGoal'];
            $test['goalLink'] = $test['postGoal'];
        }

        return $test;
    }

    public function getStatsByVariation($variantId) {
        global $wpdb;

        $wpdb->hide_errors();

        $participants = $wpdb->get_var($wpdb->prepare("
        SELECT COUNT(variantId)
        FROM %i
        WHERE variantId = %s AND track = 'P';
        ", $this->logTable, $variantId));

        $switchers = $wpdb->get_var($wpdb->prepare("
        SELECT COUNT(variantId)
        FROM %i
        WHERE variantId = %s AND track = 'S';
        ", $this->logTable, $variantId));

        $conversions = $wpdb->get_var($wpdb->prepare("
        SELECT COUNT(variantId)
        FROM %i
        WHERE variantId = %s AND track = 'C';
        ", $this->logTable, $variantId));

        $wpdb->show_errors();

        return [$participants - $switchers, $conversions];
    }

    public function getEnabledVariantsByGoal($goal, $goalType = '') {
        global $wpdb;

        $wpdb->hide_errors();

        $variants = $wpdb->get_results(
            $wpdb->prepare(
                "SELECT t.id AS testId, v.id AS variantId, t.isEnabled
                 FROM %i AS t INNER JOIN %i AS v ON v.testId = t.id
                 WHERE t.postGoal = %s AND t.isEnabled = 1
                 AND ( %s = '' OR t.postGoalType = %s )",
                $this->abTestTable,
                $this->variantTable,
                $goal,
                $goalType,
                $goalType
            )
        );

        $wpdb->show_errors();

        return array_map(
            function ($variant) {
                $variant = (array) $variant;
                $variant['isEnabled'] = (bool) $variant['isEnabled'];

                return $variant;
            },
            $variants
        );
    }

    public function addTracking($variantId, $type, $date = false) {
        global $wpdb;

        $wpdb->hide_errors();

        if ( $date ) {
            $wpdb->query(
                $wpdb->prepare(
                    'INSERT INTO %i (variantId, track, `date`) VALUES (%s, %s, %s)',
                    $this->logTable,
                    $variantId,
                    $type,
                    $date
                )
            );
        } else {
            $wpdb->query(
                $wpdb->prepare(
                    'INSERT INTO %i (variantId, track) VALUES (%s, %s)',
                    $this->logTable,
                    $variantId,
                    $type
                )
            );
        }

        $wpdb->show_errors();

        $this->updateVariationStats($variantId);
    }

    public function getAllTracking() {
        global $wpdb;

        $wpdb->hide_errors();

        $results = $wpdb->get_results( $wpdb->prepare( 'SELECT variantId, track, `date` FROM %i', $this->logTable ) );

        $wpdb->show_errors();

        return $results;
    }

    private function updateVariationStats($variantId) {
        global $wpdb;

        list($participants, $conversions) = $this->getStatsByVariation($variantId);

        $wpdb->hide_errors();
        $wpdb->update(
            $this->variantTable,
            array( 'participants' => $participants, 'conversions' => $conversions ),
            array( 'id' => $variantId ),
            array( '%d', '%d' ),
            array( '%s' )
        );
        $wpdb->show_errors();
    }

    public function wipeTestDataFromPost($postId) {
        global $wpdb;

        $wpdb->hide_errors();

        $wpdb->query(
            $wpdb->prepare(
                'DELETE c FROM %i AS c
                 INNER JOIN %i AS v ON c.variantId = v.id
                 INNER JOIN %i AS t ON v.testId = t.id
                 WHERE t.postId = %d',
                $this->variantConditionTable,
                $this->variantTable,
                $this->abTestTable,
                $postId
            )
        );
        $wpdb->query(
            $wpdb->prepare(
                'DELETE v, t FROM %i AS v
                 INNER JOIN %i AS t ON v.testId = t.id
                 WHERE t.postId = %d',
                $this->variantTable,
                $this->abTestTable,
                $postId
            )
        );

        $wpdb->show_errors();
    }

    public function archiveTestDataFromPost($postId) {
        global $wpdb;

        $wpdb->hide_errors();

        $wpdb->update( $this->abTestTable, array( 'isArchived' => 1 ), array( 'postId' => $postId ), '%d', '%d' );

        $wpdb->show_errors();
    }

    public function insertTest($postId, $testData) {
        global $wpdb;

        $isEnabled = isset($testData['isEnabled']) && (bool) $testData['isEnabled'] ? 1 : 0;
        $startedAt = isset($testData['startedAt']) ? $testData['startedAt'] : '';
        $postGoal = isset($testData['postGoal']) ? $testData['postGoal'] : 0;

        $wpdb->hide_errors();
        // Keep the original SQL write semantics. The CRUD helpers reject a whole
        // row before MySQL can apply its column length and SQL mode rules.
        $wpdb->query(
            $wpdb->prepare(
                'REPLACE INTO %i (id, postId, isEnabled, startedAt, title, control, postGoal, postGoalType, isArchived)
                 VALUES (%s, %s, %d, %s, %s, %s, %s, %s, 0)',
                $this->abTestTable,
                $testData['id'],
                $postId,
                $isEnabled,
                $startedAt,
                $testData['title'],
                $testData['control'],
                $postGoal,
                $testData['postGoalType']
            )
        );
        $wpdb->show_errors();
    }

    public function updateTest($testData) {
        $currentData = $this->getTestById($testData['id']);

        if (
            $testData["isEnabled"]
            && $currentData["startedAt"] === "0000-00-00 00:00:00"
        ) {
            $testData["startedAt"] = gmdate( 'Y-m-d H:i' );
        }

        $mergedData = array_merge($currentData, $testData);

        $this->insertTest($mergedData['postId'], $mergedData);

        return $this->mapToOutput($mergedData);
    }

    public function insertVariant($testId, $variant) {
        global $wpdb;

        list($participants, $conversions) = $this->getStatsByVariation($variant['id']);

        $wpdb->hide_errors();
        $wpdb->query(
            $wpdb->prepare(
                'REPLACE INTO %i (id, testId, name, participants, conversions) VALUES (%s, %s, %s, %d, %d)',
                $this->variantTable,
                $variant['id'],
                $testId,
                $variant['name'],
                $participants,
                $conversions
            )
        );
        $wpdb->show_errors();
    }

    public function insertVariantCondition($variant, $condition) {
        global $wpdb;

        $wpdb->hide_errors();
        $wpdb->query(
            $wpdb->prepare(
                'INSERT INTO %i (`variantId`, `key`, `value`) VALUES (%s, %s, %s)',
                $this->variantConditionTable,
                $variant['id'],
                $condition['key'],
                $condition['value']
            )
        );
        $wpdb->show_errors();
    }
}
