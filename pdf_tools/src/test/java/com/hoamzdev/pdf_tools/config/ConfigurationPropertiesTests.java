package com.hoamzdev.pdf_tools.config;

import java.time.Duration;

import com.hoamzdev.pdf_tools.config.properties.LibreOfficeProperties;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ConfigurationPropertiesTests {

    @Test
    void rejectsUnboundedLibreOfficeParallelismAndTimeout() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var properties = new LibreOfficeProperties("soffice", 5, Duration.ZERO, Duration.ofSeconds(30));
            assertThat(factory.getValidator().validate(properties))
                    .extracting(violation -> violation.getPropertyPath().toString())
                    .contains("maxConcurrentProcesses", "processTimeout");
        }
    }
}
