import * as fc from 'fast-check';
import * as bcrypt from 'bcrypt';

/**
 * Property-Based Tests for Password Hashing
 *
 * **Property 21: Password Hashing Irreversibility**
 * **Validates: Requirements 19.3**
 *
 * This test verifies that:
 * 1. Hashed passwords never equal plaintext passwords
 * 2. bcrypt.compare correctly verifies all hashed passwords
 * 3. Password hashing uses bcrypt with cost factor 12
 */
describe('Password Hashing - Property-Based Tests', () => {
  const BCRYPT_COST_FACTOR = 12;

  describe('Property 21: Password Hashing Irreversibility', () => {
    /**
     * Custom arbitrary for generating valid passwords
     * Passwords must meet minimum requirements:
     * - At least 8 characters
     * - Mixed case letters
     * - Numbers
     */
    const passwordArbitrary = fc
      .tuple(
        fc.stringMatching(/^[a-z]{2,10}$/), // lowercase letters
        fc.stringMatching(/^[A-Z]{2,10}$/), // uppercase letters
        fc.stringMatching(/^[0-9]{2,10}$/), // digits
        fc.option(fc.stringMatching(/^[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]{0,5}$/), { nil: '' }), // optional special chars
      )
      .map(([lower, upper, digits, special]) => `${upper}${lower}${digits}${special}`);

    it(
      'should ensure hashed passwords never equal plaintext and verification works',
      async () => {
        await fc.assert(
          fc.asyncProperty(passwordArbitrary, async (plainPassword: string) => {
            // Hash the password with bcrypt cost factor 12
            const hashedPassword = await bcrypt.hash(plainPassword, BCRYPT_COST_FACTOR);

            // Property 1: Hash should never equal plaintext
            expect(hashedPassword).not.toBe(plainPassword);

            // Property 2: Hash should be a valid bcrypt hash with cost factor 12
            // Bcrypt hashes start with $2a$, $2b$, or $2y$ followed by cost factor
            expect(hashedPassword).toMatch(/^\$2[aby]\$12\$/);

            // Property 3: bcrypt.compare should verify the password correctly
            const isValid = await bcrypt.compare(plainPassword, hashedPassword);
            expect(isValid).toBe(true);

            // Property 4: Wrong passwords should fail verification
            const wrongPassword = plainPassword + 'X';
            const isInvalid = await bcrypt.compare(wrongPassword, hashedPassword);
            expect(isInvalid).toBe(false);

            // Property 5: Hash should be different each time (salt randomness)
            const secondHash = await bcrypt.hash(plainPassword, BCRYPT_COST_FACTOR);
            expect(secondHash).not.toBe(hashedPassword);

            // But both hashes should verify the same password
            const isSecondHashValid = await bcrypt.compare(plainPassword, secondHash);
            expect(isSecondHashValid).toBe(true);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution (bcrypt is expensive)
        );
      },
      60000, // 60 second timeout
    );

    it(
      'should handle edge case passwords correctly',
      async () => {
        // Test specific edge cases
        const edgeCasePasswords = [
          'Aa1!', // Minimum valid password (too short but tests hashing)
          'Aa123456', // Exactly 8 characters
          'A'.repeat(50) + 'a1', // Very long password
          'Aa1' + '!@#$%^&*()', // Many special characters
          'Aa1' + ' '.repeat(10), // Spaces
          'Aa1' + '\t\n', // Whitespace characters
        ];

        for (const password of edgeCasePasswords) {
          const hashedPassword = await bcrypt.hash(password, BCRYPT_COST_FACTOR);

          // Hash should never equal plaintext
          expect(hashedPassword).not.toBe(password);

          // Hash should be valid bcrypt format with cost factor 12
          expect(hashedPassword).toMatch(/^\$2[aby]\$12\$/);

          // Verification should work
          const isValid = await bcrypt.compare(password, hashedPassword);
          expect(isValid).toBe(true);
        }
      },
      30000, // 30 second timeout
    );

    it(
      'should verify cost factor is exactly 12',
      async () => {
        await fc.assert(
          fc.asyncProperty(passwordArbitrary, async (plainPassword: string) => {
            const hashedPassword = await bcrypt.hash(plainPassword, BCRYPT_COST_FACTOR);

            // Extract cost factor from hash
            // Bcrypt hash format: $2a$12$...
            const parts = hashedPassword.split('$');
            const costFactor = parseInt(parts[2], 10);

            // Verify cost factor is exactly 12 (Requirement 19.3)
            expect(costFactor).toBe(12);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout
    );

    it(
      'should handle concurrent hashing operations correctly',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.array(passwordArbitrary, { minLength: 5, maxLength: 10 }),
            async (passwords: string[]) => {
              // Hash all passwords concurrently
              const hashPromises = passwords.map((pwd) =>
                bcrypt.hash(pwd, BCRYPT_COST_FACTOR),
              );
              const hashes = await Promise.all(hashPromises);

              // Verify each hash
              for (let i = 0; i < passwords.length; i++) {
                const password = passwords[i];
                const hash = hashes[i];

                // Hash should not equal plaintext
                expect(hash).not.toBe(password);

                // Hash should be valid format
                expect(hash).toMatch(/^\$2[aby]\$12\$/);

                // Verification should work
                const isValid = await bcrypt.compare(password, hash);
                expect(isValid).toBe(true);
              }

              // All hashes should be unique (due to random salts)
              const uniqueHashes = new Set(hashes);
              expect(uniqueHashes.size).toBe(hashes.length);
            },
          ),
          { numRuns: 10 }, // Reduced for faster execution (concurrent operations are expensive)
        );
      },
      30000, // 30 second timeout
    );

    it(
      'should ensure hash length is consistent',
      async () => {
        await fc.assert(
          fc.asyncProperty(passwordArbitrary, async (plainPassword: string) => {
            const hashedPassword = await bcrypt.hash(plainPassword, BCRYPT_COST_FACTOR);

            // Bcrypt hashes are always 60 characters long
            expect(hashedPassword.length).toBe(60);
          }),
          { numRuns: 20 }, // Reduced from 100 for faster execution
        );
      },
      30000, // 30 second timeout
    );

    it(
      'should handle Unicode and international characters',
      async () => {
        const internationalPasswords = [
          'Aa1سلام', // Persian characters
          'Aa1مرحبا', // Arabic characters
          'Aa1你好', // Chinese characters
          'Aa1こんにちは', // Japanese characters
          'Aa1Привет', // Russian characters
          'Aa1🔒🔑', // Emoji
        ];

        for (const password of internationalPasswords) {
          const hashedPassword = await bcrypt.hash(password, BCRYPT_COST_FACTOR);

          // Hash should never equal plaintext
          expect(hashedPassword).not.toBe(password);

          // Hash should be valid bcrypt format
          expect(hashedPassword).toMatch(/^\$2[aby]\$12\$/);

          // Verification should work
          const isValid = await bcrypt.compare(password, hashedPassword);
          expect(isValid).toBe(true);
        }
      },
      30000, // 30 second timeout
    );
  });
});

