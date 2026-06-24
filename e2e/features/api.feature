# language: en
@api
Feature: Backend API
  Core API endpoints respond correctly

  @smoke
  Scenario: Health endpoint is up
    When I GET "/health"
    Then the response status should be 200

  Scenario: Explore content endpoint returns items
    When I GET "/content/explore?limit=5"
    Then the response status should be 200
    And the JSON response should have an array property "items"

  Scenario: Explore media URLs are well-formed (no double /api)
    When I GET "/content/explore?limit=5"
    Then no media url in the response should contain "/api/api/"

  Scenario: Explore media thumbnails are reachable
    When I GET "/content/explore?limit=3"
    Then every item thumbnail should return status 200

  Scenario: Wallet pricing endpoint requires authentication
    When I GET "/wallet/pricing"
    Then the response status should be 401

  Scenario: Protected endpoint rejects anonymous access
    When I GET "/storage/usage"
    Then the response status should be 401
