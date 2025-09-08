#!/usr/bin/env python3
"""
Ed25519 JWS-like license signer for kasanepdf
Python version of sign-license.mjs

Usage examples:
  python sign-license.py --plan pro --features flatten,sanitize_embeds --days 30 --sub user@example.com
  python sign-license.py --free
  python sign-license.py --plan pro --features flatten,strip_js --no-exp   # perpetual
"""

import argparse
import base64
import json
import os
import time
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.hazmat.backends import default_backend

def base64url_encode(data: bytes) -> str:
    """Encode bytes to base64url string."""
    return base64.urlsafe_b64encode(data).decode('ascii').rstrip('=')

def base64url_decode(s: str) -> bytes:
    """Decode base64url string to bytes."""
    # Add padding if needed
    missing_padding = len(s) % 4
    if missing_padding:
        s += '=' * (4 - missing_padding)
    return base64.urlsafe_b64decode(s)

def sign_license(sk_hex: str, kid: str = 'dev', aud: str = 'kasanepdf',
                plan: str = 'pro', features: str = 'flatten,sanitize_embeds,strip_js',
                days: int = 30, no_exp: bool = False, sub: str = None, iss: str = None) -> str:
    """Generate signed license token."""

    # Load private key
    sk_bytes = bytes.fromhex(sk_hex)
    private_key = ed25519.Ed25519PrivateKey.from_private_bytes(sk_bytes)

    # Current time
    now = int(time.time())
    iat = now
    nbf = now - 5

    # Expiration
    exp = None
    if not no_exp:
        exp = now + days * 24 * 60 * 60

    # Plan and features
    if plan == 'free':
        features_list = []
    else:
        features_list = [f.strip() for f in features.split(',') if f.strip()]

    # Payload
    payload = {
        'aud': aud,
        'iat': iat,
        'nbf': nbf,
        'plan': plan,
        'features': features_list,
        'ver': 1
    }
    if exp:
        payload['exp'] = exp
    if sub:
        payload['sub'] = sub
    if iss:
        payload['iss'] = iss

    # Header
    header = {
        'alg': 'EdDSA',
        'kid': kid,
        'typ': 'LJC'
    }

    # Encode header and payload
    header_b64 = base64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    payload_b64 = base64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))

    # Signing input
    signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')

    # Sign
    signature = private_key.sign(signing_input)
    signature_b64 = base64url_encode(signature)

    # Token
    token = f"LJC:{header_b64}.{payload_b64}.{signature_b64}"
    return token

def main():
    parser = argparse.ArgumentParser(description='Sign kasanepdf license')
    parser.add_argument('--kid', default='dev', help='Key ID')
    parser.add_argument('--aud', default=os.getenv('VITE_LICENSE_AUD', 'kasanepdf'), help='Audience')
    parser.add_argument('--plan', default='pro', choices=['free', 'pro'], help='Plan')
    parser.add_argument('--features', default='flatten,sanitize_embeds,strip_js', help='Features (comma-separated)')
    parser.add_argument('--days', type=int, default=30, help='Validity days')
    parser.add_argument('--no-exp', action='store_true', help='No expiration')
    parser.add_argument('--sub', help='Subject')
    parser.add_argument('--iss', help='Issuer')

    args = parser.parse_args()

    # Get secret key from environment
    sk_hex = os.getenv('KASANEPDF_DEV_SK_HEX')
    if not sk_hex:
        print("Error: KASANEPDF_DEV_SK_HEX environment variable not set")
        return

    # Handle negative days for expired licenses
    days = args.days

    token = sign_license(
        sk_hex=sk_hex,
        kid=args.kid,
        aud=args.aud,
        plan=args.plan,
        features=args.features,
        days=days,
        no_exp=args.no_exp,
        sub=args.sub,
        iss=args.iss
    )

    print(token)

if __name__ == '__main__':
    main()
