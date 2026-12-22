package com.hoamzdev.pdf_tools.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class OpenApiConfig {

    @Bean
    OpenAPI pdfToolsOpenApi() {
        return new OpenAPI()
                .info(new Info().title("PDF Tools API").version("v1"));
    }
}
