import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc._log_exporter import OTLPLogExporter
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.instrumentation.logging.handler import LoggingHandler
from opentelemetry.sdk._logs import LoggerProvider
from opentelemetry.sdk._logs.export import BatchLogRecordProcessor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

from routers import analyze_router, chat_router, deep_dive_router, feedback_router, rephrase_router
from services.llm_service import load_llm_model

OTLP_ENDPOINT = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://otel-collector:4317")

# OpenTelemetry Tracingの設定
resource = Resource.create({"service.name": "llm-service"})
provider = TracerProvider(resource=resource)
processor = BatchSpanProcessor(
    OTLPSpanExporter(endpoint=OTLP_ENDPOINT, insecure=True)
)  # OTLP CollectorのgRPCエンドポイント
provider.add_span_processor(processor)
trace.set_tracer_provider(provider)

# OpenTelemetry Loggingの設定
log_provider = LoggerProvider(resource=resource)
log_exporter = OTLPLogExporter(endpoint=OTLP_ENDPOINT, insecure=True)
log_provider.add_log_record_processor(BatchLogRecordProcessor(log_exporter))
handler = LoggingHandler(level=logging.INFO, logger_provider=log_provider)
logging.getLogger().addHandler(handler)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await load_llm_model()
    yield


app = FastAPI(lifespan=lifespan)


# FastAPIアプリケーションの計装
FastAPIInstrumentor.instrument_app(app)
# httpxクライアントの計装
HTTPXClientInstrumentor().instrument()

app.include_router(feedback_router.router)
app.include_router(chat_router.router)
app.include_router(analyze_router.router)
app.include_router(rephrase_router.router)
app.include_router(deep_dive_router.router)
