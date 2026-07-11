package com.pinet.feature.calendar.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.news.domain.StockNews;
import com.pinet.feature.news.provider.NaverStockNewsProvider;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class NewsDerivedCompanyEventProviderTest {

    @Test
    void extractsFutureEarningsDateAndTimeFromRelatedNews() {
        NaverStockNewsProvider newsProvider = mock(NaverStockNewsProvider.class);
        when(newsProvider.getNews("005930", "삼성전자", 100)).thenReturn(List.of(news(
                "1",
                "삼성전자, 오는 30일 오전 10시 2분기 실적 발표",
                "실적 설명회와 컨퍼런스콜을 진행할 예정입니다.",
                "2026-07-12T09:00+09:00"
        )));

        List<MarketEvent> events = new NewsDerivedCompanyEventProvider(newsProvider)
                .getEvents(YearMonth.of(2026, 7), "005930", "삼성전자");

        assertThat(events).singleElement().satisfies(event -> {
            assertThat(event.eventType()).isEqualTo("EARNINGS");
            assertThat(event.date().toString()).isEqualTo("2026-07-30");
            assertThat(event.time()).isEqualTo("10:00");
            assertThat(event.source()).isEqualTo("관련 뉴스 기반 예상 · 연합뉴스");
        });
    }

    @Test
    void extractsClinicalScheduleInNextMonthAndSkipsPastDates() {
        NaverStockNewsProvider newsProvider = mock(NaverStockNewsProvider.class);
        when(newsProvider.getNews("005930", "삼성전자", 100)).thenReturn(List.of(
                news("future", "삼성전자, 내달 3일 임상 3상 결과 발표", "학회에서 데이터를 공개할 예정입니다.", "2026-07-12T09:00+09:00"),
                news("past", "삼성전자, 7월 5일 잠정 실적 발표", "이미 발표한 실적입니다.", "2026-07-12T10:00+09:00")
        ));

        List<MarketEvent> august = new NewsDerivedCompanyEventProvider(newsProvider)
                .getEvents(YearMonth.of(2026, 8), "005930", "삼성전자");
        List<MarketEvent> july = new NewsDerivedCompanyEventProvider(newsProvider)
                .getEvents(YearMonth.of(2026, 7), "005930", "삼성전자");

        assertThat(august).singleElement().satisfies(event -> {
            assertThat(event.eventType()).isEqualTo("CLINICAL");
            assertThat(event.date().toString()).isEqualTo("2026-08-03");
        });
        assertThat(july).isEmpty();
    }

    private StockNews news(String id, String title, String summary, String publishedAt) {
        return new StockNews(
                id,
                "005930",
                "삼성전자",
                title,
                "연합뉴스",
                OffsetDateTime.parse(publishedAt),
                summary,
                "https://example.com/" + id
        );
    }
}
