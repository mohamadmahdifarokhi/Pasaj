# language: en
@ui @reduced-motion
Feature: Reduced-motion regression suite
  As a visitor who prefers reduced motion
  I want the platform to honor prefers-reduced-motion: reduce
  So that motion tokens collapse, decorative animations pause, and scroll
  transitions snap rather than ease

  # Implements UI/UX Overhaul task 11.7 — Playwright reduced-motion regression
  # suite. Validates Requirements 1.8 and 10.7.
  # Design: Reduced-motion regression check.

  Background:
    Given reduced motion is preferred
    And I open the home page

  @smoke
  Scenario: Motion duration tokens collapse to 0ms
    Then the "--motion-fast" token should collapse to 0ms
    And the "--motion-base" token should collapse to 0ms
    And the "--motion-slow" token should collapse to 0ms

  Scenario: Transition durations are effectively disabled
    Then all element transition durations should be at or below 10ms

  Scenario: Decorative animations are paused
    Then all element animation durations should be at or below 10ms

  Scenario: Scroll-driven header transition snaps rather than eases
    When I scroll the page down by 600 pixels
    Then the floating header transition should snap rather than ease

  Scenario: Programmatic scrolling jumps without smooth easing
    Then the document scroll behavior should be "auto"
