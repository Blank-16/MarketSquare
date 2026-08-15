package com.marketplace.common.dto;

import java.util.List;

/** Uniform error envelope returned by every failed API call. */
public record ErrorResponse(ErrorBody error) {

    public record ErrorBody(String code, String message, List<String> details) {}

    public static ErrorResponse of(String code, String message, List<String> details) {
        return new ErrorResponse(new ErrorBody(code, message, details));
    }
}
