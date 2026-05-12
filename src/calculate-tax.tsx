import { useState, useEffect, useRef } from "react";
import { List, Icon, ActionPanel, Action } from "@raycast/api";

const API_URL = "https://cleartax.in/f/itr/tax_calculator_results/";
const CURRENT_YEAR = new Date().getFullYear().toString();
const AGE_GROUP = "NotSenior";

function formatINR(num: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "decimal",
    maximumFractionDigits: 0,
  }).format(num);
}

export default function Command() {
  const [searchText, setSearchText] = useState("");
  const [tax, setTax] = useState<number | null>(null);
  const [netIncome, setNetIncome] = useState<number | null>(null);
  const [monthly, setMonthly] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    const sal = parseInt(searchText.replace(/,/g, ""), 10);
    if (isNaN(sal) || sal <= 0) {
      setTax(null);
      setNetIncome(null);
      setMonthly(null);
      setError(null);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: {
            accept: "application/json, text/plain, */*",
            "content-type": "application/json",
            origin: "https://cleartax.in",
            referer: "https://cleartax.in/paytax/taxcalculator",
          },
          body: JSON.stringify({
            Year: CURRENT_YEAR,
            AgeGroup: AGE_GROUP,
            TaxableSalary: sal,
          }),
        });

        if (!response.ok) {
          throw new Error(`API request failed with status ${response.status}`);
        }

        const data = (await response.json()) as { newBudgetNewRegime: { taxPayable: string | null } };
        const taxVal = parseInt(data.newBudgetNewRegime.taxPayable || "0");
        setTax(taxVal);
        setNetIncome(sal - taxVal);
        setMonthly(Math.round((sal - taxVal) / 12));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to calculate tax");
        setTax(null);
        setNetIncome(null);
        setMonthly(null);
      } finally {
        setIsLoading(false);
      }
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchText]);

  if (error) {
    return (
      <List
        searchText={searchText}
        onSearchTextChange={setSearchText}
        searchBarPlaceholder="Enter annual salary..."
        isLoading={isLoading}
      >
        <List.EmptyView icon={Icon.ExclamationMark} title={error} />
      </List>
    );
  }

  return (
    <List
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Enter annual salary..."
      isLoading={isLoading}
    >
      {tax !== null ? (
        <>
          <List.Item
            icon={Icon.Minus}
            title="Tax Deducted"
            subtitle={`₹${formatINR(tax)}`}
            accessories={[{ tag: { value: "Annual", color: "#ff6363" } }]}
            actions={
              <ActionPanel>
                <Action.CopyToClipboard content={`₹${formatINR(tax)}`} />
              </ActionPanel>
            }
          />
          <List.Item
            icon={Icon.BankNote}
            title="Net Income (Annual)"
            subtitle={`₹${formatINR(netIncome!)}`}
            accessories={[{ tag: { value: "Annual", color: "#36cf60" } }]}
            actions={
              <ActionPanel>
                <Action.CopyToClipboard content={`₹${formatINR(netIncome!)}`} />
              </ActionPanel>
            }
          />
          <List.Item
            icon={Icon.Calendar}
            title="Net Income (Monthly)"
            subtitle={`₹${formatINR(monthly!)}`}
            accessories={[{ tag: { value: "Monthly", color: "#36cf60" } }]}
            actions={
              <ActionPanel>
                <Action.CopyToClipboard content={`₹${formatINR(monthly!)}`} />
              </ActionPanel>
            }
          />
        </>
      ) : (
        <List.EmptyView
          icon={Icon.Calculator}
          title="Enter your annual salary"
          description="Type your salary above to calculate tax under the new regime"
        />
      )}
    </List>
  );
}
