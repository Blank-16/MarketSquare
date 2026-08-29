package com.marketplace.auth.mfa;

final class Base32Codec {

  private static final char[] ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".toCharArray();

  private Base32Codec() {}

  static String encode(byte[] value) {
    StringBuilder encoded = new StringBuilder((value.length * 8 + 4) / 5);
    int buffer = 0;
    int bitsInBuffer = 0;
    for (byte current : value) {
      buffer = (buffer << 8) | Byte.toUnsignedInt(current);
      bitsInBuffer += 8;
      while (bitsInBuffer >= 5) {
        encoded.append(ALPHABET[(buffer >> (bitsInBuffer - 5)) & 0x1f]);
        bitsInBuffer -= 5;
      }
    }
    if (bitsInBuffer > 0) {
      encoded.append(ALPHABET[(buffer << (5 - bitsInBuffer)) & 0x1f]);
    }
    return encoded.toString();
  }
}
