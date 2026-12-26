<?php

namespace ABTestingForWP;

class ABTestContentParser {

    public static function hasValidTestId($attributes) {
        // Preserve the case-sensitive alphabet used by the editor's shortid generator.
        return isset($attributes['id'])
            && is_string($attributes['id'])
            && preg_match('/\A[A-Za-z0-9_-]+\z/', $attributes['id']);
    }

    public static function testDataFromContent($content) {
        preg_match_all('/<!-- wp:ab-testing-for-wp\/ab-test-block (.+) -->/', $content, $matches);

        $testData = [];

        foreach ($matches[1] as $data) {
            $attributes = json_decode($data, true);
            if (self::hasValidTestId($attributes)) {
                $testData[] = $attributes;
            }
        }

        return $testData;
    }

    public static function findTestInContent($content, $testId) {
        $testData = ABTestContentParser::testDataFromContent($content);

        foreach ($testData as $data) {
            if ($data['id'] === $testId) {
                return $data;
            }
        }

      return false;
  }

}
