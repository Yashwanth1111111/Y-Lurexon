package com.ylurexon.backend;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import org.junit.jupiter.api.Test;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StoreTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    String account() throws Exception {
        String data=json.writeValueAsString(java.util.Map.of("name","Test","email",UUID.randomUUID()+"@example.com","password",UUID.randomUUID().toString()));
        mvc.perform(post("/api/v1/auth/register").contentType("application/json").content(data)).andExpect(status().isOk());
        String result=mvc.perform(post("/api/v1/auth/login").contentType("application/json").content(data)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer "+json.readTree(result).get("token").asText();
    }
    @Test void purchaseIsPrivate() throws Exception {
        String a=account(),b=account(),auth="Authorization";
        mvc.perform(get("/api/store/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/store/admin/orders").header(auth,a)).andExpect(status().isForbidden());
        mvc.perform(put("/api/store/me/1").header(auth,a).contentType("application/json").content("{\"quantity\":1,\"saved\":true}")).andExpect(status().isOk());
        mvc.perform(post("/api/store/orders").header(auth,a).contentType("application/json").content("{\"1\":1}")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(75000));
        mvc.perform(get("/api/store/me").header(auth,b)).andExpect(jsonPath("$.orders").isEmpty()).andExpect(jsonPath("$.selections").isEmpty());
        mvc.perform(get("/api/store/me").header(auth,a)).andExpect(jsonPath("$.orders[0].total").value(75000)).andExpect(jsonPath("$.selections[0].quantity").value(0));
    }
    @Autowired org.springframework.jdbc.core.JdbcTemplate db;
    @Test @org.springframework.security.test.context.support.WithMockUser(roles="ADMIN")
    void listingLifecycle() throws Exception {
        var listing=db.queryForMap("select * from listings where id=1");
        listing.put("name","Integration sample");
        mvc.perform(post("/api/store/admin/products").contentType("application/json").content(json.writeValueAsBytes(listing))).andExpect(status().isOk());
        long id=db.queryForObject("select max(id) from listings",Long.class);
        listing.put("stock",0);
        mvc.perform(put("/api/store/admin/products/"+id).contentType("application/json").content(json.writeValueAsBytes(listing))).andExpect(status().isOk());
        assertEquals(0,db.queryForObject("select stock from listings where id=?",Integer.class,id));
        mvc.perform(delete("/api/store/admin/products/"+id)).andExpect(status().isOk());
        assertFalse(db.queryForObject("select active from listings where id=?",Boolean.class,id));
    }
    @Test void rejectsInvalidRequests() throws Exception {
        mvc.perform(get("/api/store/me").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/store/me/1").header("Authorization",account()).contentType("application/json").content("{\"quantity\":-1}")).andExpect(status().isBadRequest());
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
    }
}
