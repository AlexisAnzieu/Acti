import { Box, Flex, Icon, Link, Text } from "@chakra-ui/react";
import { useTranslation } from "next-i18next";
import { BsGithub } from "react-icons/bs";

const FooterComponent = () => {
  const { t } = useTranslation("common");

  return (
    <Box as="footer" borderTop="1px solid" borderColor="line">
      <Flex
        maxW="1280px"
        mx="auto"
        px={{ base: 4, md: 12 }}
        py={6}
        wrap="wrap"
        justify="space-between"
        gap={2}
        fontSize="sm"
        color="muted"
      >
        <Link href="https://www.h2t.club" isExternal textDecoration="underline">
          {t("footer.initiative")}
        </Link>
        <Flex align="center" gap={4}>
          <Text>contact@h2t.club</Text>
          <Link
            href="https://github.com/AlexisAnzieu/Acti"
            isExternal
            aria-label={t("footer.github")}
            display="inline-flex"
          >
            <Icon as={BsGithub} boxSize={5} />
          </Link>
        </Flex>
      </Flex>
    </Box>
  );
};

export default FooterComponent;
