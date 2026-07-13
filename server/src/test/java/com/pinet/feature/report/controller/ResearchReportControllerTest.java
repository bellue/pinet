package com.pinet.feature.report.controller;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.pinet.common.exception.InvalidRequestException;
import com.pinet.feature.report.provider.NaverResearchReportProvider;
import java.util.List;
import org.junit.jupiter.api.Test;

class ResearchReportControllerTest {

    private final NaverResearchReportProvider provider = mock(NaverResearchReportProvider.class);
    private final ResearchReportController controller = new ResearchReportController(provider);

    @Test
    void normalizesAndDeduplicatesSymbols() {
        controller.getReports(List.of(" 005930 ", "005930", "000660"));

        verify(provider).getReports(List.of("005930", "000660"));
    }

    @Test
    void rejectsInvalidSymbolInsteadOfSilentlyDroppingIt() {
        assertThatThrownBy(() -> controller.getReports(List.of("005930", "invalid")))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessage("종목코드는 6자리 숫자여야 합니다.");
        verifyNoInteractions(provider);
    }
}
