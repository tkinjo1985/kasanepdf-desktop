#!/usr/bin/env python3
"""
Example of using sign_license module from another Python file
"""

import os
import sys

# Add parent directory to path to import scripts module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from scripts.sign_license import sign_license

def generate_pro_perpetual_license():
    """Generate a perpetual Pro license"""

    sk_hex = os.getenv('KASANEPDF_DEV_SK_HEX')
    if not sk_hex:
        print("Error: KASANEPDF_DEV_SK_HEX environment variable not set")
        return None

    # Generate a perpetual Pro license
    token = sign_license(
        sk_hex=sk_hex,
        kid='prod',
        aud='kasanepdf',
        plan='pro',
        features='flatten,sanitize_embeds,strip_js',
        days=0,  # Not used when no_exp=True
        no_exp=True,  # No expiration
        sub='pro-user@example.com',
        iss='kasanepdf-issuer'
    )

    return token

if __name__ == '__main__':
    print("Generating Pro perpetual license...")

    token = generate_pro_perpetual_license()
    if token:
        print("\nPro Perpetual License:")
        print(token)
    else:
        print("Failed to generate license")
