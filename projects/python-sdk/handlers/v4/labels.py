from fingerprint_server_sdk import (
    LabelSubmissionBulkEvent,
    LabelSubmissionBulkRequest,
    LabelSubmissionEventRequest,
    LabelSubmissionLabel,
    LabelSubmissionUploadRequest,
)
from flask import request

from handlers.v4.fingerprint_client import create_client, create_response


def _parse_labels(labels):
    return [LabelSubmissionLabel(label=item.get('label'), state=item.get('state')) for item in labels or []]


# The request models are built inside the callbacks, so that client-side validation errors become 400 responses.


def submit_event_fraud_labels():
    body = request.get_json()
    api_instance = create_client()
    return create_response(lambda: api_instance.submit_event_fraud_labels_with_http_info(
        LabelSubmissionEventRequest(
            event_id=body.get('event_id'),
            labels=_parse_labels(body.get('labels')),
        )
    ))


def submit_bulk_fraud_labels():
    body = request.get_json()
    api_instance = create_client()
    return create_response(lambda: api_instance.submit_bulk_fraud_labels_with_http_info(
        LabelSubmissionBulkRequest(
            events=[
                LabelSubmissionBulkEvent(
                    event_id=event.get('event_id'),
                    labels=_parse_labels(event.get('labels')),
                )
                for event in body.get('events') or []
            ],
        )
    ))


def start_fraud_labels_upload():
    body = request.get_json()
    api_instance = create_client()
    return create_response(lambda: api_instance.start_fraud_labels_upload_with_http_info(
        LabelSubmissionUploadRequest(file_name=body.get('file_name'))
    ))


def list_label_submissions():
    api_instance = create_client()
    return create_response(lambda: api_instance.list_label_submissions_with_http_info(
        status=request.args.getlist('status') or None,
        limit=request.args.get('limit', type=int),
        pagination_key=request.args.get('pagination_key'),
    ))


def get_label_submission():
    source_id = request.args.get('source_id', '')
    api_instance = create_client()
    return create_response(lambda: api_instance.get_label_submission_with_http_info(source_id))
