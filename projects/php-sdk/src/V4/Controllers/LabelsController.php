<?php

namespace PHP_SDK\V4\Controllers;

use Fingerprint\ServerSdk\Model\LabelSubmissionBulkEvent;
use Fingerprint\ServerSdk\Model\LabelSubmissionBulkRequest;
use Fingerprint\ServerSdk\Model\LabelSubmissionEventRequest;
use Fingerprint\ServerSdk\Model\LabelSubmissionLabel;
use Fingerprint\ServerSdk\Model\LabelSubmissionStatus;
use Fingerprint\ServerSdk\Model\LabelSubmissionUploadRequest;
use GuzzleHttp\Psr7\Response;
use GuzzleHttp\Psr7\ServerRequest;
use PHP_SDK\V4\FingerprintClient;
use Psr\Http\Message\MessageInterface;

class LabelsController
{
    public function submitEventFraudLabels(ServerRequest $request, Response $response): MessageInterface
    {
        return FingerprintClient::createResponse($response, function () use ($request) {
            $body = self::parseBody($request);

            $labelsRequest = new LabelSubmissionEventRequest();
            $labelsRequest->setEventId($body['event_id'] ?? '');
            $labelsRequest->setLabels(self::parseLabels($body['labels'] ?? []));

            return FingerprintClient::createFromQueryParams($body)->submitEventFraudLabelsWithHttpInfo($labelsRequest);
        });
    }

    public function submitBulkFraudLabels(ServerRequest $request, Response $response): MessageInterface
    {
        return FingerprintClient::createResponse($response, function () use ($request) {
            $body = self::parseBody($request);

            $events = array_map(function (array $event) {
                $bulkEvent = new LabelSubmissionBulkEvent();
                $bulkEvent->setEventId($event['event_id'] ?? '');
                $bulkEvent->setLabels(self::parseLabels($event['labels'] ?? []));

                return $bulkEvent;
            }, $body['events'] ?? []);

            $labelsRequest = new LabelSubmissionBulkRequest();
            $labelsRequest->setEvents($events);

            return FingerprintClient::createFromQueryParams($body)->submitBulkFraudLabelsWithHttpInfo($labelsRequest);
        });
    }

    public function startFraudLabelsUpload(ServerRequest $request, Response $response): MessageInterface
    {
        return FingerprintClient::createResponse($response, function () use ($request) {
            $body = self::parseBody($request);

            $uploadRequest = new LabelSubmissionUploadRequest();
            $uploadRequest->setFileName($body['file_name'] ?? '');

            return FingerprintClient::createFromQueryParams($body)->startFraudLabelsUploadWithHttpInfo($uploadRequest);
        });
    }

    public function listLabelSubmissions(ServerRequest $request, Response $response): MessageInterface
    {
        return FingerprintClient::createResponse($response, function () use ($request) {
            $queryParams = $request->getQueryParams();
            $statuses = self::parseStatuses($request->getUri()->getQuery());

            return FingerprintClient::createFromQueryParams($queryParams)->listLabelSubmissionsWithHttpInfo(
                status: $statuses ?: null,
                limit: isset($queryParams['limit']) ? (int) $queryParams['limit'] : null,
                pagination_key: $queryParams['pagination_key'] ?? null,
            );
        });
    }

    public function getLabelSubmission(ServerRequest $request, Response $response): MessageInterface
    {
        $queryParams = $request->getQueryParams();
        $sourceId = $queryParams['source_id'] ?? '';
        $client = FingerprintClient::createFromQueryParams($queryParams);

        return FingerprintClient::createResponse($response, fn() => $client->getLabelSubmissionWithHttpInfo($sourceId));
    }

    private static function parseBody(ServerRequest $request): array
    {
        return json_decode((string) $request->getBody(), true) ?? [];
    }

    /**
     * @return LabelSubmissionLabel[]
     */
    private static function parseLabels(array $labels): array
    {
        return array_map(function (array $item) {
            $label = new LabelSubmissionLabel();
            $label->setLabel($item['label'] ?? '');
            $label->setState($item['state'] ?? false);

            return $label;
        }, $labels);
    }

    /**
     * Reads the raw query string, since getQueryParams() keeps only the last value of a repeated key (status=a&status=b).
     *
     * @return LabelSubmissionStatus[]
     */
    private static function parseStatuses(string $rawQuery): array
    {
        $statuses = [];
        foreach (explode('&', $rawQuery) as $pair) {
            $parts = explode('=', $pair, 2);
            if ($parts[0] === 'status' && isset($parts[1])) {
                $statuses[] = LabelSubmissionStatus::from(urldecode($parts[1]));
            }
        }

        return $statuses;
    }
}
