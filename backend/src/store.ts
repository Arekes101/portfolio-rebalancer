import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  paginateScan,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { Store, StoredPortfolio } from "./types";

export function createStore(region: string, TableName: string): Store {
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));

  return {
    async get(userId, portfolioId) {
      const { Item } = await client.send(new GetCommand({ TableName, Key: { userId, portfolioId } }));
      return Item as StoredPortfolio | undefined;
    },

    async create(portfolio) {
      await client.send(new PutCommand({ TableName, Item: portfolio }));
    },

    async update(userId, portfolioId, changes) {
      const fields = Object.entries(changes);
      try {
        const { Attributes } = await client.send(
          new UpdateCommand({
            TableName,
            Key: { userId, portfolioId },
            UpdateExpression: `SET ${fields.map((_, i) => `#f${i} = :v${i}`).join(", ")}`,
            ConditionExpression: "attribute_exists(userId)",
            ExpressionAttributeNames: Object.fromEntries(fields.map(([name], i) => [`#f${i}`, name])),
            ExpressionAttributeValues: Object.fromEntries(fields.map(([, value], i) => [`:v${i}`, value])),
            ReturnValues: "ALL_NEW",
          }),
        );
        return Attributes as StoredPortfolio;
      } catch (error) {
        if (error instanceof ConditionalCheckFailedException) {
          return undefined;
        }
        throw error;
      }
    },

    async *all() {
      for await (const page of paginateScan({ client }, { TableName })) {
        yield* (page.Items ?? []) as StoredPortfolio[];
      }
    },
  };
}
