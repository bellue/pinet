package com.pinet.common.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.pinet.common.exception.ExternalApiException;
import com.pinet.common.exception.InsufficientDataException;
import com.pinet.common.exception.InvalidRequestException;
import com.pinet.common.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClientException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void mapsKnownExceptionsToDistinctHttpResponses() {
        assertResponse(
                handler.handleInvalidRequest(new InvalidRequestException("invalid")),
                HttpStatus.BAD_REQUEST,
                "INVALID_REQUEST"
        );
        assertResponse(
                handler.handleNotFound(new ResourceNotFoundException("missing")),
                HttpStatus.NOT_FOUND,
                "RESOURCE_NOT_FOUND"
        );
        assertResponse(
                handler.handleExternalApi(new ExternalApiException("unavailable")),
                HttpStatus.BAD_GATEWAY,
                "EXTERNAL_API_UNAVAILABLE"
        );
        assertResponse(
                handler.handleRestClient(new RestClientException("connection refused")),
                HttpStatus.BAD_GATEWAY,
                "EXTERNAL_API_UNAVAILABLE"
        );
        assertResponse(
                handler.handleInsufficientData(new InsufficientDataException("insufficient")),
                HttpStatus.UNPROCESSABLE_CONTENT,
                "INSUFFICIENT_DATA"
        );
    }

    @Test
    void hidesUnexpectedExceptionDetails() {
        ResponseEntity<ApiError> response = handler.handleUnexpected(new RuntimeException("secret detail"));

        assertResponse(response, HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_SERVER_ERROR");
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).doesNotContain("secret detail");
    }

    private void assertResponse(ResponseEntity<ApiError> response, HttpStatus status, String code) {
        assertThat(response.getStatusCode()).isEqualTo(status);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().code()).isEqualTo(code);
    }
}
